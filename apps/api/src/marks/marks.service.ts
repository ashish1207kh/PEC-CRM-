import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MarksState } from '@prisma/client';
import { Role } from '@campusone/shared-types';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PolicyService } from '../policy/policy.service';
import { ScopeResolverService } from '../rbac/scope.service';

export function toAnnaGrade(score: number, esePct = 100): { grade: string; points: number; passed: boolean } {
  if (esePct < 45 || score < 50) return { grade: 'U', points: 0, passed: false };
  if (score >= 91) return { grade: 'O', points: 10, passed: true };
  if (score >= 81) return { grade: 'A+', points: 9, passed: true };
  if (score >= 71) return { grade: 'A', points: 8, passed: true };
  if (score >= 61) return { grade: 'B+', points: 7, passed: true };
  if (score >= 56) return { grade: 'B', points: 6, passed: true };
  return { grade: 'C', points: 5, passed: true };
}

export function boxCoxGradeCohort(
  entries: Array<{ studentId: string; total: number; esePct: number }>,
): Array<{ studentId: string; grade: string; points: number; passed: boolean; mode: 'FIXED' | 'BOX_COX' }> {
  if (entries.length <= 30) {
    return entries.map((e) => ({ studentId: e.studentId, ...toAnnaGrade(e.total, e.esePct), mode: 'FIXED' }));
  }

  const passed = entries.filter((e) => e.esePct >= 45 && e.total >= 50);
  if (passed.length < 5) {
    return entries.map((e) => ({ studentId: e.studentId, ...toAnnaGrade(e.total, e.esePct), mode: 'BOX_COX' }));
  }

  // Evaluate lambda grid [-1..2] minimizing skewness of transformed passed scores
  const transform = (x: number, lam: number) => (Math.abs(lam) < 1e-6 ? Math.log(Math.max(x, 1)) : (Math.pow(Math.max(x, 1), lam) - 1) / lam);
  let bestLam = 1;
  let bestSkew = Number.POSITIVE_INFINITY;
  for (let lam = -1; lam <= 2.001; lam += 0.25) {
    const ys = passed.map((p) => transform(p.total, lam));
    const n = ys.length;
    const mean = ys.reduce((a, b) => a + b, 0) / n;
    const m2 = ys.reduce((a, y) => a + Math.pow(y - mean, 2), 0) / n;
    const std = Math.sqrt(m2) || 1;
    const skew = Math.abs(ys.reduce((a, y) => a + Math.pow((y - mean) / std, 3), 0) / n);
    if (skew < bestSkew) {
      bestSkew = skew;
      bestLam = lam;
    }
  }

  const tys = passed.map((p) => ({ studentId: p.studentId, y: transform(p.total, bestLam) }));
  const mean = tys.reduce((a, b) => a + b.y, 0) / tys.length;
  const std = Math.sqrt(tys.reduce((a, b) => a + Math.pow(b.y - mean, 2), 0) / tys.length) || 1;

  const yMap = new Map(tys.map((t) => [t.studentId, t.y]));
  return entries.map((e) => {
    if (e.esePct < 45 || e.total < 50) {
      return { studentId: e.studentId, grade: 'U', points: 0, passed: false, mode: 'BOX_COX' };
    }
    const y = yMap.get(e.studentId) ?? transform(e.total, bestLam);
    const z = (y - mean) / std;
    if (z >= 1.5) return { studentId: e.studentId, grade: 'O', points: 10, passed: true, mode: 'BOX_COX' };
    if (z >= 0.75) return { studentId: e.studentId, grade: 'A+', points: 9, passed: true, mode: 'BOX_COX' };
    if (z >= 0.0) return { studentId: e.studentId, grade: 'A', points: 8, passed: true, mode: 'BOX_COX' };
    if (z >= -0.75) return { studentId: e.studentId, grade: 'B+', points: 7, passed: true, mode: 'BOX_COX' };
    if (z >= -1.5) return { studentId: e.studentId, grade: 'B', points: 6, passed: true, mode: 'BOX_COX' };
    return { studentId: e.studentId, grade: 'C', points: 5, passed: true, mode: 'BOX_COX' };
  });
}

@Injectable()
export class MarksService {
  constructor(
    private prisma: PrismaService,
    private policy: PolicyService,
    private scopeResolver: ScopeResolverService,
  ) {}

  async listAssessments(institutionId: string, actor?: { sub: string; role: string }) {
    let subjectFilter: { in: string[] } | undefined;
    if (actor) {
      const resolved = await this.scopeResolver.resolve(institutionId, actor.sub, actor.role);
      const strictSubjectScoped = [Role.FACULTY, Role.CLASS_ADVISOR].includes(actor.role as Role);
      if (!resolved.hasInstitutionWide && !resolved.hasPlatformWide) {
        if (resolved.subjectIds.length > 0) {
          subjectFilter = { in: resolved.subjectIds };
        } else if (strictSubjectScoped) {
          subjectFilter = { in: [] };
        }
      }
    }
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.assessment.findMany({
        where: { institutionId, ...(subjectFilter ? { subjectId: subjectFilter } : {}) },
        include: { components: true, marks: true },
      }),
    );
  }

  async upsertDraftMark(
    institutionId: string,
    actorId: string,
    assessmentId: string,
    studentId: string,
    score: number,
    opts?: { camScore?: number; eseScore?: number; eseMax?: number; attemptNumber?: number; actorRole?: Role },
  ) {
    const examPol = await this.policy.getActivePolicy(institutionId, 'POL-EXM-2024');
    const attemptExpiryThreshold = Number(examPol?.rules?.camValidAttempts ?? 3) + 1;
    const attemptNumber = opts?.attemptNumber ?? 1;

    return this.prisma.withTenant(institutionId, async (tx) => {
      const assessment = await tx.assessment.findUnique({ where: { id: assessmentId } });
      if (!assessment) throw new NotFoundException('Assessment not found');
      const student = await tx.student.findFirst({where:{institutionId,id:studentId},select:{sectionId:true}});
      if(!student)throw new NotFoundException('Student not found');
      if(opts?.actorRole===Role.FACULTY && !await tx.facultyAllocation.findFirst({where:{institutionId,facultyUserId:actorId,sectionId:student.sectionId,subjectId:assessment.subjectId}}))throw new ForbiddenException('This class is not assigned to you.');
      if (!Number.isFinite(score)||score < 0 || score > assessment.maxMarks) {
        throw new BadRequestException(`Score ${score} must be between 0 and ${assessment.maxMarks}`);
      }

      // Clause 11.2.2: 4th+ attempt waives CAM weightage; 100% ESE determines grade
      let camScore = opts?.camScore ?? 0;
      const eseScore = opts?.eseScore ?? score;
      let effectiveTotal = score;
      if (attemptNumber >= attemptExpiryThreshold) {
        camScore = 0;
        effectiveTotal = opts?.eseMax ? (eseScore / opts.eseMax) * 100 : eseScore;
      }

      const latest = await tx.markEntry.findFirst({
        where: { institutionId, assessmentId, studentId },
        orderBy: { version: 'desc' },
      });

      const nextVersion = latest && latest.state === MarksState.PUBLISHED ? latest.version + 1 : (latest?.version ?? 1);
      const entry =
        latest && latest.state !== MarksState.PUBLISHED
          ? await tx.markEntry.update({
              where: { id: latest.id },
              data: { camScore, eseScore, score: effectiveTotal, attemptNumber, state: MarksState.DRAFT, submittedBy: actorId },
            })
          : await tx.markEntry.create({
              data: {
                institutionId,
                assessmentId,
                studentId,
                version: nextVersion,
                attemptNumber,
                camScore,
                eseScore,
                score: effectiveTotal,
                state: MarksState.DRAFT,
                submittedBy: actorId,
              },
            });

      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'MARK_UPSERT', entity: 'MarkEntry', entityId: entry.id, metadata: { score: effectiveTotal, attemptNumber, version: entry.version } },
      });
      return entry;
    });
  }

  async transitionState(institutionId: string, actorId: string, actorRole: Role, markId: string, nextState: MarksState, reason?: string) {
    if (nextState === MarksState.PUBLISHED && ![Role.EXAM_CONTROLLER, Role.PRINCIPAL].includes(actorRole)) {
      throw new ForbiddenException('Only Controller of Examinations or Principal can publish final marks');
    }
    if (nextState === MarksState.HOD_APPROVED && ![Role.HOD, Role.DEAN, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(actorRole)) {
      throw new ForbiddenException('Only HOD, Dean, Principal, or Admin can approve submitted marks');
    }
    if (nextState === MarksState.EXAM_CELL_VALIDATED && ![Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.INSTITUTION_SUPER_ADMIN].includes(actorRole)) {
      throw new ForbiddenException('Only Exam Cell Staff or Controller of Examinations can verify marks');
    }
    if (nextState === MarksState.REOPENED && ![Role.EXAM_CONTROLLER, Role.PRINCIPAL].includes(actorRole)) {
      throw new ForbiddenException('Only Controller of Examinations or Principal can reopen published marks');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.markEntry.findUnique({ where: { id: markId } });
      if (!existing) throw new NotFoundException('Mark entry not found');

      if (existing.state === MarksState.PUBLISHED && nextState !== MarksState.REOPENED) {
        throw new BadRequestException('Published marks cannot be overwritten; create a reopened new version instead');
      }
      if (nextState === MarksState.HOD_APPROVED && existing.submittedBy === actorId) {
        throw new ForbiddenException('Self-approval prohibited: marks submitter cannot approve the HOD verification step even via a second role');
      }

      const transitions:Partial<Record<MarksState,MarksState[]>>={
        DRAFT:[MarksState.FACULTY_VERIFIED],
        REOPENED:[MarksState.FACULTY_VERIFIED],
        FACULTY_VERIFIED:[MarksState.HOD_APPROVED],
        HOD_APPROVED:[MarksState.EXAM_CELL_VALIDATED],
        EXAM_CELL_VALIDATED:[MarksState.PUBLISHED],
        PUBLISHED:[MarksState.REOPENED],
      };
      if(!transitions[existing.state]?.includes(nextState)) throw new BadRequestException('Complete the previous review step first.');
      if(nextState===MarksState.FACULTY_VERIFIED&&actorRole!==Role.FACULTY)throw new ForbiddenException('Faculty verification required.');
      if (nextState === MarksState.REOPENED) {
        if (!reason?.trim()) throw new BadRequestException('Reason is required to reopen published marks');
        const created = await tx.markEntry.create({
          data: {
            institutionId,
            assessmentId: existing.assessmentId,
            studentId: existing.studentId,
            version: existing.version + 1,
            attemptNumber: existing.attemptNumber,
            camScore: existing.camScore,
            eseScore: existing.eseScore,
            score: existing.score,
            state: MarksState.DRAFT,
          },
        });
        await tx.auditLog.create({
          data: { institutionId, actorId, action: 'MARK_REOPENED_NEW_VERSION', entity: 'MarkEntry', entityId: created.id, metadata: { previousMarkId: markId, newVersion: created.version, reason } },
        });
        return created;
      }

      const entry = await tx.markEntry.update({
        where: { id: markId, institutionId, state: existing.state },
        data: {
          state: nextState,
          ...(nextState === MarksState.FACULTY_VERIFIED ? { submittedBy: actorId } : {}),
          ...(nextState === MarksState.HOD_APPROVED || nextState === MarksState.EXAM_CELL_VALIDATED ? { verifiedBy: actorId } : {}),
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: `MARK_${nextState}`, entity: 'MarkEntry', entityId: markId },
      });
      return entry;
    });
  }

  async getStudentPublishedMarks(
    institutionId: string,
    studentUserIdOrId: string,
    actor?: { sub: string; role: Role },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { institutionId, OR: [{ id: studentUserIdOrId }, { userId: studentUserIdOrId }] },
      });
      if (!student) return [];

      if (actor?.role === Role.STUDENT && student.userId !== actor.sub) {
        throw new ForbiddenException('Students can only view their own published marks');
      }
      if (actor?.role === Role.PARENT) {
        const parent = await tx.parent.findUnique({
          where: { institutionId_userId: { institutionId, userId: actor.sub } },
          include: { children: { where: { verified: true } } },
        });
        if (!parent || !parent.children.some((c) => c.studentId === student.id)) {
          throw new ForbiddenException('Parents can only view verified linked children');
        }
      }

      const rows = await tx.markEntry.findMany({
        where: { institutionId, studentId: student.id, state: MarksState.PUBLISHED },
        include: { assessment: true },
        orderBy: { version: 'desc' },
      });
      return rows.map((r) => ({ ...r, ...toAnnaGrade(r.score) }));
    });
  }

  async processAiScan(institutionId: string, actorId: string, assessmentId: string, fileName: string, buffer: Buffer,actorRole?:Role) {
    await this.prisma.withTenant(institutionId,async tx=>{
      const assessment=await tx.assessment.findFirst({where:{institutionId,id:assessmentId}});
      if(!assessment)throw new NotFoundException('Assessment not found');
      if(actorRole===Role.FACULTY&&!await tx.facultyAllocation.findFirst({where:{institutionId,facultyUserId:actorId,subjectId:assessment.subjectId}}))throw new ForbiddenException('This subject is not assigned to you.');
    });
    let extracted: {
      template_id: string;
      model_version?: string;
      predictions: Array<{ register_number: string; digits: string[]; score: number; confidence: number; needs_review: boolean }>;
      manual_review_required: boolean;
    };
    if (!buffer.length) throw new BadRequestException('Select a marksheet image.');
    try {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array(buffer)]), fileName);
      const aiHeaders: Record<string, string> = {};
      if (process.env.AI_INTERNAL_TOKEN) {
        aiHeaders['x-ai-internal-token'] = process.env.AI_INTERNAL_TOKEN;
      }
      const res = await fetch(process.env.CAMPUS_SHEET_ENDPOINT || 'http://127.0.0.1:8000/process-sheet', {
        method: 'POST', body: form, headers: aiHeaders, redirect: 'error', signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error();
      extracted = await res.json() as typeof extracted;
      if (!Array.isArray(extracted.predictions) || !extracted.predictions.length ||
        extracted.model_version === 'local-fallback-v1' ||
        extracted.predictions.some(row => !row.register_number || !Number.isFinite(row.score) || !Number.isFinite(row.confidence))) throw new Error();
      extracted.manual_review_required = true;
    } catch {
      throw new BadRequestException('No scores saved. Check the scanner and image, or enter marks manually.');
    }

    const digest = createHash('sha256').update(buffer).digest('hex').slice(0, 12);
    const objectKey = `marks-scans/${institutionId}/${Date.now()}-${digest}-${fileName}`;

    return this.prisma.withTenant(institutionId, async (tx) => {
      const tmpl =
        (await tx.marksTemplate.findFirst({ where: { institutionId } })) ??
        (await tx.marksTemplate.create({
          data: { institutionId, templateCode: 'PEC-TMPL-2024-V1', title: 'Standard Boxed Sheet', schemaJson: { maxMarks: 100 } },
        }));

      const upload = await tx.marksUpload.create({
        data: {
          institutionId,
          assessmentId,
          templateId: tmpl.id,
          uploadedBy: actorId,
          fileName,
          objectKey,
          status: 'EXTRACTED_PENDING_REVIEW',
        },
      });

      const preds = extracted.predictions ?? [];
      const avgConfidence = preds.length > 0 ? preds.reduce((s, p) => s + p.confidence, 0) / preds.length : 0;

      // Sort low-confidence rows first for prioritized human review
      const sortedJson = {
        ...extracted,
        predictions: [...preds].sort((a, b) => a.confidence - b.confidence),
      };

      const extraction = await tx.marksExtraction.create({
        data: {
          institutionId,
          uploadId: upload.id,
          modelVersion: extracted.model_version ?? 'opencv-knn-paddle-v1',
          extractedJson: sortedJson as object,
          avgConfidence,
        },
      });

      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'AI_SHEET_EXTRACTED', entity: 'MarksUpload', entityId: upload.id, metadata: { objectKey, avgConfidence } },
      });

      return { upload, extraction };
    });
  }

  listAiScans(institutionId: string,actor?:{role:Role;sub:string}) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.marksUpload.findMany({
        where: { institutionId,...(actor?.role===Role.FACULTY?{uploadedBy:actor.sub}:{}) },
        include: { extractions: { include: { approvals: true } }, template: true },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async approveAiScan(
    institutionId: string,
    actorId: string,
    uploadId: string,
    rows: Array<{ registerNumber: string; score: number }>,actorRole?:Role,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const locked=await tx.marksUpload.updateMany({where:{institutionId,id:uploadId,status:'EXTRACTED_PENDING_REVIEW',...(actorRole===Role.FACULTY?{uploadedBy:actorId}:{})},data:{status:'REVIEWING'}});
      if(locked.count!==1)throw new BadRequestException('This sheet is unavailable or was already processed.');
      const upload = await tx.marksUpload.findUnique({
        where: { id: uploadId },
        include: { extractions: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });
      if (!upload) throw new NotFoundException('Marks upload not found');
      if (upload.status === 'APPROVED') throw new BadRequestException('Already approved');

      const extraction = upload.extractions[0];
      if (!extraction) throw new NotFoundException('Extraction missing for upload');

      const assessment = await tx.assessment.findFirstOrThrow({where:{institutionId,id:upload.assessmentId}});
      if (extraction.modelVersion==='local-fallback-v1' || !Array.isArray(rows) || !rows.length ||
          rows.some(r=>!r?.registerNumber || !Number.isFinite(r.score) || r.score<0 || r.score>assessment.maxMarks) ||
          new Set(rows.map(r=>r.registerNumber)).size!==rows.length)
        throw new BadRequestException('Check the scan, register numbers and marks before saving.');
      for (const row of rows) {
        const stu = await tx.student.findUnique({
          where: { institutionId_registerNumber: { institutionId, registerNumber: row.registerNumber } },
        });
        if (!stu) throw new BadRequestException("Unrecognized register number. No draft saved.");
        if(actorRole===Role.FACULTY&&!await tx.facultyAllocation.findFirst({where:{institutionId,facultyUserId:actorId,subjectId:assessment.subjectId,sectionId:stu.sectionId}}))throw new ForbiddenException('Student outside your assigned class.');
        if(await tx.markEntry.findFirst({where:{institutionId,assessmentId:assessment.id,studentId:stu.id}}))throw new BadRequestException('Marks already exist. Review the existing entry.');
        {
          await tx.markEntry.create({
            data: { institutionId, assessmentId: upload.assessmentId, studentId: stu.id, score: row.score, state: MarksState.DRAFT, version: 1 },
          });
        }
      }

      const approval = await tx.marksApproval.create({
        data: {
          institutionId,
          extractionId: extraction.id,
          reviewerId: actorId,
          approverId: actorId,
          corrections: rows as object,
          decision: 'APPROVED',
          approvedAt: new Date(),
        },
      });

      const updated = await tx.marksUpload.update({
        where: { id: uploadId },
        data: { status: 'APPROVED' },
      });

      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'AI_SCAN_HUMAN_APPROVED', entity: 'MarksUpload', entityId: uploadId, metadata: { count: rows.length, approvalId: approval.id } },
      });
      return { upload: updated, approval };
    });
  }
}
