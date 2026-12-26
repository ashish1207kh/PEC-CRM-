import {packUpload,unpackUpload} from './vault-codec';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { Role as SharedRole } from '@campusone/shared-types';
import { createHash, randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { PrismaService } from '../prisma/prisma.service';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'text/csv',
  'text/plain',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.csv', '.txt', '.xls', '.xlsx']);
const MAX_BYTES = 10 * 1024 * 1024;

@Injectable()
export class StorageService {
  private readonly vaultRoot = process.env.STORAGE_VAULT_DIR
    ? path.resolve(process.env.STORAGE_VAULT_DIR)
    : path.resolve(process.cwd(), 'storage_vault');

  constructor(private prisma: PrismaService) {}

  async uploadFile(
    institutionId: string,
    uploadedById: string,
    file: Express.Multer.File,
    meta: { entityType: string; entityId: string; category?: string },
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please choose a non-empty file to upload.');
    }
    if (file.size > MAX_BYTES || file.buffer.length > MAX_BYTES) {
      throw new BadRequestException('File is larger than the 10 MB limit.');
    }
    const mimeType = (file.mimetype || 'application/octet-stream').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new BadRequestException(
        `Unsupported file format (${mimeType}). Upload PDF, JPG, PNG, WEBP, CSV, XLSX, or TXT.`,
      );
    }

    const baseName = path.basename(file.originalname || 'document').replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = path.extname(baseName).toLowerCase();
    if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        `File extension "${ext || 'none'}" is blocked for security. Allowed: PDF, PNG, JPG, WEBP, CSV, XLSX, TXT.`,
      );
    }
    const buf = file.buffer;
    const validSignature =
      ((mimeType === 'application/pdf' || ext === '.pdf') && buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === '%PDF') ||
      ((mimeType === 'image/png' || ext === '.png') && buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) ||
      ((mimeType === 'image/jpeg' || mimeType === 'image/jpg' || ext === '.jpg' || ext === '.jpeg') && buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) ||
      ((mimeType === 'image/webp' || ext === '.webp') && buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') ||
      (ext === '.xlsx' && buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b) ||
      (ext === '.xls' && buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) ||
      ((mimeType === 'text/plain' || mimeType === 'text/csv' || ext === '.txt' || ext === '.csv') &&
        !/<script\b|<iframe\b|<!doctype\s+html|<html\b|javascript:/i.test(buf.subarray(0, Math.min(buf.length, 4096)).toString('utf8')));
    if (!validSignature) {
      throw new BadRequestException('File contents do not match the declared file type or contain unsafe markup.');
    }

    const fileId = randomUUID();
    const packed=await packUpload(buf,ext,process.env.CAMPUSONE_COMPRESS_UPLOADS!=='false');
    const diskName=packed.suffix ? fileId+packed.suffix : fileId+'_'+baseName;
    const storageKey = path.posix.join(institutionId, diskName);
    const tenantDir = path.join(this.vaultRoot, institutionId);
    const fullDiskPath = path.resolve(tenantDir,diskName);
    if (!fullDiskPath.startsWith(path.resolve(this.vaultRoot, institutionId) + path.sep)) {
      throw new BadRequestException('Invalid storage path.');
    }

    const checksumSha256 = createHash('sha256').update(file.buffer).digest('hex');
    await fs.mkdir(tenantDir, { recursive: true });
    await fs.writeFile(fullDiskPath, packed.bytes, {flag:"wx", mode:0o600});

    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const stored = await tx.storedFile.create({
        data: {
          id: fileId,
          institutionId,
          uploadedById,
          entityType: meta.entityType || 'GENERAL',
          entityId: meta.entityId || institutionId,
          category: meta.category || 'DOCUMENT',
          fileName: baseName,
          mimeType,
          sizeBytes: file.buffer.length,
          checksumSha256,
          storageKey,
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId: uploadedById,
          action: 'FILE_UPLOADED',
          entity: 'StoredFile',
          entityId: stored.id,
          metadata: {
            fileName: baseName,
            mimeType,
            sizeBytes: stored.sizeBytes,
            entityType: stored.entityType,
            entityId: stored.entityId,
            checksumSha256,
          },
        },
      });
      return stored;
    });
  }

  private async getAllowedEntityIdsForRestrictedRole(
    tx: Prisma.TransactionClient,
    institutionId: string,
    userId: string,
    role: Role,
  ): Promise<Set<string> | null> {
    if (role !== Role.STUDENT && role !== Role.PARENT) {
      return null;
    }
    const allowed = new Set<string>([userId]);
    if (role === Role.STUDENT) {
      const stu = await tx.student.findFirst({ where: { institutionId, userId }, select: { id: true } });
      if (stu) allowed.add(stu.id);
    } else if (role === Role.PARENT) {
      const parent = await tx.parent.findUnique({
        where: { institutionId_userId: { institutionId, userId } },
        include: { children: { where: { verified: true }, select: { studentId: true } } },
      });
      if (parent) {
        parent.children.forEach((c) => allowed.add(c.studentId));
      }
    }
    const myRequests = await tx.changeRequest.findMany({
      where: { institutionId, requesterId: userId },
      select: { id: true, attachmentFileId: true },
    });
    myRequests.forEach((r) => {
      allowed.add(r.id);
      if (r.attachmentFileId) allowed.add(r.attachmentFileId);
    });
    return allowed;
  }

  listFiles(
    institutionId: string,
    actorId: string,
    actorRole: SharedRole,
    filter?: { entityType?: string; entityId?: string; category?: string; search?: string },
  ) {
    const roleEnum = actorRole as Role;
    return this.prisma.withTenant(institutionId, async (tx) => {
      const allowedSet = await this.getAllowedEntityIdsForRestrictedRole(tx, institutionId, actorId, roleEnum);
      const rows = await tx.storedFile.findMany({
        where: {
          institutionId,
          ...(filter?.entityType ? { entityType: filter.entityType } : {}),
          ...(filter?.entityId ? { entityId: filter.entityId } : {}),
          ...(filter?.category ? { category: filter.category } : {}),
          ...(filter?.search
            ? { fileName: { contains: filter.search.trim(), mode: 'insensitive' } }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
      });

      const scoped = allowedSet
        ? rows.filter(
            (r) =>
              r.uploadedById === actorId ||
              allowedSet.has(r.entityId) ||
              allowedSet.has(r.id) ||
              r.entityType === 'Institution',
          )
        : rows;

      const uploaderIds = Array.from(new Set(scoped.map((r) => r.uploadedById)));
      const users = uploaderIds.length
        ? await tx.user.findMany({
            where: { institutionId, id: { in: uploaderIds } },
            select: { id: true, fullName: true, role: true },
          })
        : [];
      const userMap = new Map(users.map((u) => [u.id, u]));

      return scoped.map((f) => ({
        ...f,
        uploadedByName: userMap.get(f.uploadedById)?.fullName ?? 'Campus Staff',
      }));
    });
  }

  async getFileForDownload(institutionId: string, actorId: string, actorRole: SharedRole, id: string) {
    const roleEnum = actorRole as Role;
    const record = await this.prisma.withTenant(institutionId, async (tx) => {
      const found = await tx.storedFile.findFirst({ where: { id, institutionId } });
      if (!found) return null;
      const allowedSet = await this.getAllowedEntityIdsForRestrictedRole(tx, institutionId, actorId, roleEnum);
      if (
        allowedSet &&
        found.uploadedById !== actorId &&
        !allowedSet.has(found.entityId) &&
        !allowedSet.has(found.id) &&
        found.entityType !== 'Institution'
      ) {
        throw new ForbiddenException('You do not have permission to open this private file.');
      }
      return found;
    });
    if (!record) {
      throw new NotFoundException('File not found in this institution vault.');
    }
    const diskPath = path.resolve(this.vaultRoot, record.storageKey);
    if (!diskPath.startsWith(path.resolve(this.vaultRoot, institutionId) + path.sep)) {
      throw new BadRequestException('Invalid storage location.');
    }
    const bytes = await fs.readFile(diskPath).catch(() => {
      throw new NotFoundException('Stored file payload missing from disk vault.');
    });
    return { record, buffer: await unpackUpload(bytes,record,MAX_BYTES) };
  }

  async deleteFile(institutionId: string, actorId: string, id: string) {
    const removed = await this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.storedFile.findFirst({ where: { id, institutionId } });
      if (!existing) throw new NotFoundException('File not found.');
      await tx.storedFile.delete({ where: { id: existing.id } });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'FILE_DELETED',
          entity: 'StoredFile',
          entityId: existing.id,
          metadata: { fileName: existing.fileName, entityType: existing.entityType },
        },
      });
      return existing;
    });
    const diskPath = path.resolve(this.vaultRoot, removed.storageKey);
    if (diskPath.startsWith(path.resolve(this.vaultRoot, institutionId) + path.sep)) {
      await fs.unlink(diskPath).catch(() => undefined);
    }
    return { ok: true, id: removed.id };
  }

  getAnalytics(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const files = await tx.storedFile.findMany({
        where: { institutionId },
        select: { sizeBytes: true, category: true, entityType: true, storageKey: true },
      });
      const totalBytes = files.reduce((s, f) => s + f.sizeBytes, 0);
      const compressedCount = files.filter((f) => f.storageKey.endsWith('.gz')).length;
      const byCategory = new Map<string, { category: string; files: number; bytes: number }>();
      const byEntityType = new Map<string, { entityType: string; files: number; bytes: number }>();
      for (const f of files) {
        const c = byCategory.get(f.category) ?? { category: f.category, files: 0, bytes: 0 };
        c.files += 1;
        c.bytes += f.sizeBytes;
        byCategory.set(f.category, c);

        const e = byEntityType.get(f.entityType) ?? { entityType: f.entityType, files: 0, bytes: 0 };
        e.files += 1;
        e.bytes += f.sizeBytes;
        byEntityType.set(f.entityType, e);
      }
      const quotaBytes = 5 * 1024 * 1024 * 1024;
      return {
        totalFiles: files.length,
        totalBytes,
        quotaBytes,
        availableBytes: Math.max(0, quotaBytes - totalBytes),
        compressedCount,
        compressionEnabled: process.env.CAMPUSONE_COMPRESS_UPLOADS !== 'false',
        byCategory: Array.from(byCategory.values()),
        byEntityType: Array.from(byEntityType.values()),
      };
    });
  }
}
