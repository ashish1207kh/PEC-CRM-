import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { loadSharp, SharpMetadata } from './sharp-loader';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationEngineService } from './communication-engine.service';
import { buildAccessiblePdfBuffer } from './pdf-builder';

const SENSITIVE_ENTITY_TYPES = new Set([
  'INVOICE',
  'RECEIPT',
  'PAYMENT_DOC',
  'MARKSHEET',
  'EXAM_PAPER',
  'IDENTITY',
  'STUDENT_RECORD',
  'FINANCIAL_STATEMENT',
  'ADMISSION_DOC',
  'RECOVERY',
  'CERTIFICATE',
]);

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_IMG_BYTES = 10 * 1024 * 1024;

function formatInrPaise(paise: number): string {
  return (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDateIn(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

@Injectable()
export class MediaAndPdfService {
  private readonly vaultRoot = process.env.STORAGE_VAULT_DIR
    ? path.resolve(process.env.STORAGE_VAULT_DIR)
    : path.resolve(process.cwd(), 'storage_vault');

  constructor(
    private prisma: PrismaService,
    private comms: CommunicationEngineService,
  ) {}

  private vaultFile(institutionId: string, name: string): string {
    const dir = path.resolve(this.vaultRoot, institutionId);
    const full = path.resolve(dir, name);
    if (!full.startsWith(dir + path.sep)) throw new BadRequestException('Invalid storage path');
    return full;
  }

  // ---------------- PHASES 10, 11, 12: GLOBAL IMAGE / WEBP / STORAGE GOVERNANCE ----------------
  async uploadAndOptimizeImage(
    institutionId: string,
    uploadedById: string,
    file: Express.Multer.File,
    dto: {
      entityType: string;
      entityId: string;
      targetProvider?: string;
      altText?: string;
      description?: string;
      isDecorative?: boolean;
      language?: string;
      caption?: string;
      maxWidth?: number;
    },
  ) {
    if (!file?.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Choose a non-empty image file.');
    }
    if (file.buffer.length > MAX_IMG_BYTES) {
      throw new BadRequestException('Image exceeds the 10 MB limit.');
    }
    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      throw new BadRequestException('Only JPG, JPEG, PNG, and WebP images are supported.');
    }

    const entityType = (dto.entityType || 'GENERAL_MEDIA').trim().toUpperCase();
    const targetProvider = dto.targetProvider === 'CLOUDINARY_PUBLIC' ? 'CLOUDINARY_PUBLIC' : 'PRIVATE_VAULT';

    // Mandatory policy guard: confidential documents/evidence never enter public Cloudinary
    if (targetProvider === 'CLOUDINARY_PUBLIC' && SENSITIVE_ENTITY_TYPES.has(entityType)) {
      throw new BadRequestException(
        `Security policy blocks ${entityType} files from public Cloudinary storage. Use private institutional storage.`,
      );
    }

    // Validate image buffer using Sharp (auto-orient + strip EXIF metadata + inspect actual format)
    let meta: SharpMetadata;
    try {
      meta = await loadSharp(file.buffer).metadata();
    } catch {
      throw new BadRequestException('Uploaded file is not a valid readable image.');
    }
    if (!meta.width || !meta.height || !['jpeg', 'png', 'webp'].includes(meta.format || '')) {
      throw new BadRequestException('Corrupt image dimensions or unsupported pixel encoding.');
    }

    const assetId = randomUUID();
    const tenantDir = path.resolve(this.vaultRoot, institutionId);
    await fs.mkdir(tenantDir, { recursive: true });

    const maxW = Math.min(2000, Math.max(200, dto.maxWidth ?? 1200));
    // Display WebP (metadata stripped automatically by default in Sharp unless keepMetadata is called)
    const webpBuf = await loadSharp(file.buffer)
      .rotate()
      .resize({ width: maxW, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const thumbBuf = await loadSharp(file.buffer)
      .rotate()
      .resize(128, 128, { fit: 'cover' })
      .webp({ quality: 75 })
      .toBuffer();

    const originalKey = `${institutionId}/${assetId}_orig.${meta.format}`;
    const webpKey = `${institutionId}/${assetId}.webp`;
    const thumbKey = `${institutionId}/${assetId}_thumb.webp`;

    // Retain untouched original when marksheet or official doc
    if (entityType === 'MARKSHEET' || entityType === 'OFFICIAL_DOC') {
      await fs.writeFile(this.vaultFile(institutionId, `${assetId}_orig.${meta.format}`), file.buffer, { mode: 0o600 });
    }
    await fs.writeFile(this.vaultFile(institutionId, `${assetId}.webp`), webpBuf, { mode: 0o600 });
    await fs.writeFile(this.vaultFile(institutionId, `${assetId}_thumb.webp`), thumbBuf, { mode: 0o600 });

    const effectiveProvider =
      targetProvider === 'CLOUDINARY_PUBLIC' && Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY)
        ? 'CLOUDINARY_PUBLIC'
        : 'PRIVATE_VAULT';

    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const asset = await tx.mediaAsset.create({
        data: {
          id: assetId,
          institutionId,
          uploadedById,
          entityType,
          entityId: dto.entityId || institutionId,
          storageProvider: effectiveProvider,
          originalKey,
          webpKey,
          thumbKey,
          mimeType: 'image/webp',
          originalBytes: file.buffer.length,
          webpBytes: webpBuf.length,
          width: meta.width ?? null,
          height: meta.height ?? null,
          altText: dto.isDecorative ? '' : (dto.altText ?? '').trim(),
          description: dto.description?.trim() || null,
          isDecorative: Boolean(dto.isDecorative),
          language: dto.language || 'en',
          caption: dto.caption?.trim() || null,
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId: uploadedById,
          action: 'IMAGE_PROCESSED_WEBP',
          entity: 'MediaAsset',
          entityId: asset.id,
          metadata: { entityType, originalBytes: asset.originalBytes, webpBytes: asset.webpBytes, provider: effectiveProvider },
        },
      });
      return asset;
    });
  }

  async listAssets(institutionId: string, entityType?: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) =>
      tx.mediaAsset.findMany({
        where: { institutionId, ...(entityType ? { entityType: entityType.toUpperCase() } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 60,
      }),
    );
  }

  async readAssetBytes(institutionId: string, assetId: string, variant: 'webp' | 'thumb' = 'webp') {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const asset = await tx.mediaAsset.findFirst({ where: { id: assetId, institutionId } });
      if (!asset) throw new NotFoundException('Media asset not found');
      const key = variant === 'thumb' ? asset.thumbKey || asset.webpKey : asset.webpKey;
      if (!key) throw new NotFoundException('Variant unavailable');
      const fileName = path.posix.basename(key);
      const buf = await fs.readFile(this.vaultFile(institutionId, fileName));
      return { buf, mimeType: 'image/webp', fileName };
    });
  }

  async getStorageSummary(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const [assets, files, pdfs] = await Promise.all([
        tx.mediaAsset.findMany({ where: { institutionId }, select: { originalBytes: true, webpBytes: true, storageProvider: true } }),
        tx.storedFile.findMany({ where: { institutionId }, select: { sizeBytes: true } }),
        tx.pdfDocumentRecord.count({ where: { institutionId } }),
      ]);
      const origTotal = assets.reduce((s, a) => s + a.originalBytes, 0);
      const webpTotal = assets.reduce((s, a) => s + a.webpBytes, 0);
      const vaultDocBytes = files.reduce((s, f) => s + f.sizeBytes, 0);
      const savedPct = origTotal > 0 ? Math.max(0, Math.round(((origTotal - webpTotal) / origTotal) * 100)) : 0;

      return {
        cloudinaryConfigured: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY),
        cloudinaryStatus: process.env.CLOUDINARY_CLOUD_NAME ? 'CONFIGURED' : 'LOCAL_VAULT_FALLBACK',
        mediaConversionsCount: assets.length,
        originalImageBytes: origTotal,
        optimizedWebpBytes: webpTotal,
        webpSavingsPct: savedPct,
        privateVaultDocCount: files.length,
        privatePdfCount: pdfs,
        privateVaultDocBytes: vaultDocBytes,
        estimatedMonthlyCostInr: 0,
      };
    });
  }

  // ---------------- PHASE 13: SECURE ACCESSIBLE PDF INVOICE & RECEIPT SERVICE ----------------
  async generateInvoicePdf(institutionId: string, actorId: string, invoiceId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const invoice = await tx.feeInvoice.findFirst({ where: { id: invoiceId, institutionId } });
      if (!invoice) throw new NotFoundException('Fee invoice not found');

      const [inst, student] = await Promise.all([
        tx.institution.findUnique({ where: { id: institutionId } }),
        tx.student.findUnique({
          where: { id: invoice.studentId },
          include: { section: { include: { batch: { include: { course: { include: { department: true } } } } } } },
        }),
      ]);
      if (!inst || !student) throw new NotFoundException('Institution or student profile missing');

      const deptName = student.section?.batch?.course?.department?.name || student.section?.name || 'Engineering';
      const docType = invoice.status === 'PAID' ? 'PAYMENT_RECEIPT' : 'FEE_INVOICE';
      const docNumber = invoice.receiptNo || `INV-${invoice.id.slice(0, 8).toUpperCase()}`;

      // Reuse immutable record if already generated unless transaction balance changed
      const existing = await tx.pdfDocumentRecord.findUnique({
        where: { institutionId_documentNumber: { institutionId, documentNumber: docNumber } },
      });

      const balancePaise = Math.max(0, invoice.amountPaise - invoice.paidPaise);
      const verificationCode = createHash('sha256')
        .update(`${institutionId}:${invoice.id}:${invoice.amountPaise}:${invoice.paidPaise}:${docNumber}`)
        .digest('hex')
        .slice(0, 20)
        .toUpperCase();

      const { buffer, sha256 } = buildAccessiblePdfBuffer({
        institutionName: inst.name,
        institutionAddress: inst.address || 'Aranvayal Post, Tiruvallur, Chennai - 602025',
        documentNumber: docNumber,
        documentType: docType,
        issuedDateStr: formatDateIn(invoice.paidAt ?? invoice.createdAt),
        studentName: student.fullName,
        registerNumber: student.registerNumber,
        departmentName: deptName,
        academicYear: '2025-26',
        title: invoice.title,
        totalAmountInr: formatInrPaise(invoice.amountPaise),
        paidAmountInr: formatInrPaise(invoice.paidPaise),
        balanceAmountInr: formatInrPaise(balancePaise),
        status: invoice.status,
        paymentReference: invoice.receiptNo || '',
        verificationCode,
      });

      const tenantDir = path.resolve(this.vaultRoot, institutionId);
      await fs.mkdir(tenantDir, { recursive: true });
      const fileName = `${docNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      await fs.writeFile(this.vaultFile(institutionId, fileName), buffer, { mode: 0o600 });

      const rawToken = randomBytes(18).toString('base64url');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');
      const tokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

      const record = existing
        ? await tx.pdfDocumentRecord.update({
            where: { id: existing.id },
            data: { checksumSha256: sha256, downloadTokenHash: tokenHash, tokenExpiresAt },
          })
        : await tx.pdfDocumentRecord.create({
            data: {
              institutionId,
              documentType: docType,
              documentNumber: docNumber,
              studentId: student.id,
              referenceEntityId: invoice.id,
              checksumSha256: sha256,
              storageKey: `${institutionId}/${fileName}`,
              downloadTokenHash: tokenHash,
              tokenExpiresAt,
              generatedById: actorId,
            },
          });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'INVOICE_PDF_GENERATED',
          entity: 'PdfDocumentRecord',
          entityId: record.id,
          metadata: { documentNumber: docNumber, invoiceId: invoice.id, sha256 },
        },
      });

      if (student.userId) {
        await this.comms.dispatch({
          institutionId,
          userId: student.userId,
          category: 'FEE',
          priority: 'NORMAL',
          title: `PDF ${docType === 'PAYMENT_RECEIPT' ? 'Payment Receipt' : 'Fee Invoice'} Ready`,
          body: `Accessible PDF document ${docNumber} for ${invoice.title} is available inside Fees & Receipts.`,
          actionUrl: '/student/fees',
          idempotencyKey: `pdf-ready:${record.id}`,
        });
      }

      return { record, downloadToken: rawToken, expiresAt: tokenExpiresAt };
    });
  }

  private async assertInvoiceAccess(tx: Prisma.TransactionClient, institutionId: string, actorRole: Role, actorId: string, studentId: string) {
    const privilegedFinanceRoles = new Set<Role>([
      Role.INSTITUTION_SUPER_ADMIN,
      Role.ACCOUNTS_MANAGER,
      Role.ACCOUNTS_STAFF,
      Role.PRINCIPAL,
      Role.INTERNAL_AUDITOR,
    ]);
    if (privilegedFinanceRoles.has(actorRole)) {
      return;
    }
    if (actorRole === Role.STUDENT) {
      const s = await tx.student.findFirst({ where: { id: studentId, institutionId, userId: actorId } });
      if (s) return;
    }
    if (actorRole === Role.PARENT) {
      const link = await tx.studentParent.findFirst({
        where: { institutionId, studentId, parent: { userId: actorId } },
      });
      if (link) return;
    }
    throw new ForbiddenException('You are not authorized to access this financial PDF document.');
  }

  async downloadInvoicePdf(institutionId: string, actorId: string, actorRole: Role, invoiceId: string, dlToken?: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const invoice = await tx.feeInvoice.findFirst({ where: { id: invoiceId, institutionId } });
      if (!invoice) throw new NotFoundException('Fee invoice not found');
      await this.assertInvoiceAccess(tx, institutionId, actorRole, actorId, invoice.studentId);

      let rec = await tx.pdfDocumentRecord.findFirst({ where: { institutionId, referenceEntityId: invoiceId } });
      if (!rec) {
        await this.generateInvoicePdf(institutionId, actorId, invoiceId);
        rec = await tx.pdfDocumentRecord.findFirst({ where: { institutionId, referenceEntityId: invoiceId } });
      }
      if (!rec) throw new NotFoundException('PDF record missing');

      if (dlToken) {
        const h = createHash('sha256').update(dlToken.trim()).digest('hex');
        if (rec.downloadTokenHash !== h || !rec.tokenExpiresAt || rec.tokenExpiresAt < new Date()) {
          throw new ForbiddenException('Expiring download link has expired. Generate a fresh secure link.');
        }
      }

      const fileName = path.posix.basename(rec.storageKey);
      const buffer = await fs.readFile(this.vaultFile(institutionId, fileName));

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'INVOICE_PDF_DOWNLOADED',
          entity: 'PdfDocumentRecord',
          entityId: rec.id,
          metadata: { invoiceId, documentNumber: rec.documentNumber },
        },
      });

      return { buffer, fileName, checksumSha256: rec.checksumSha256 };
    });
  }

  async getAccessibleInvoiceHtmlView(institutionId: string, actorId: string, actorRole: Role, invoiceId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const invoice = await tx.feeInvoice.findFirst({ where: { id: invoiceId, institutionId } });
      if (!invoice) throw new NotFoundException('Fee invoice not found');
      await this.assertInvoiceAccess(tx, institutionId, actorRole, actorId, invoice.studentId);

      const [inst, student] = await Promise.all([
        tx.institution.findUnique({ where: { id: institutionId }, select: { name: true, address: true } }),
        tx.student.findUnique({
          where: { id: invoice.studentId },
          include: { section: { include: { batch: { include: { course: { include: { department: true } } } } } } },
        }),
      ]);
      const deptName = student?.section?.batch?.course?.department?.name ?? student?.section?.name ?? '';
      const balancePaise = Math.max(0, invoice.amountPaise - invoice.paidPaise);
      return {
        institutionName: inst?.name ?? 'Prathyusha Engineering College',
        institutionAddress: inst?.address ?? '',
        documentNumber: invoice.receiptNo || `INV-${invoice.id.slice(0, 8).toUpperCase()}`,
        documentType: invoice.status === 'PAID' ? 'Payment Receipt' : 'Fee Invoice',
        studentName: student?.fullName ?? '',
        registerNumber: student?.registerNumber ?? '',
        department: deptName,
        title: invoice.title,
        status: invoice.status,
        totalInr: formatInrPaise(invoice.amountPaise),
        paidInr: formatInrPaise(invoice.paidPaise),
        balanceInr: formatInrPaise(balancePaise),
        issuedDate: formatDateIn(invoice.paidAt ?? invoice.createdAt),
      };
    });
  }
}
