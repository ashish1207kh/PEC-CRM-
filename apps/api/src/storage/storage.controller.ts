import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { JwtPayload, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { StorageService } from './storage.service';

@Controller('storage')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class StorageController {
  constructor(private storage: StorageService) {}

  @Get('files')
  @Roles(...Object.values(Role))
  listFiles(
    @Req() req: { user: JwtPayload },
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
  ) {
    return this.storage.listFiles(req.user.institutionId, req.user.sub, req.user.role, {
      entityType,
      entityId,
      category,
      search,
    });
  }

  @Post('upload')
  @Roles(...Object.values(Role))
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadFile(
    @Req() req: { user: JwtPayload },
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { entityType?: string; entityId?: string; category?: string },
  ) {
    return this.storage.uploadFile(req.user.institutionId, req.user.sub, file, {
      entityType: body?.entityType ?? 'GENERAL',
      entityId: body?.entityId ?? req.user.institutionId,
      category: body?.category ?? 'DOCUMENT',
    });
  }

  @Get('files/:id/download')
  @Roles(...Object.values(Role))
  async downloadFile(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { record, buffer } = await this.storage.getFileForDownload(
      req.user.institutionId,
      req.user.sub,
      req.user.role,
      id,
    );
    const safeInline =
      record.mimeType === 'application/pdf' ||
      record.mimeType === 'image/png' ||
      record.mimeType === 'image/jpeg' ||
      record.mimeType === 'image/jpg' ||
      record.mimeType === 'image/webp';
    const safeFileName = record.fileName.replace(/["\\\r\n;]/g, '_');
    res.set({
      'Content-Type': record.mimeType,
      'Content-Disposition': `${safeInline ? 'inline' : 'attachment'}; filename="${safeFileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(buffer);
  }

  @Delete('files/:id')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN,
    Role.REGISTRAR,
    Role.ADMISSION_OFFICER,
    Role.EXAM_CONTROLLER,
    Role.HOD,
  )
  deleteFile(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.storage.deleteFile(req.user.institutionId, req.user.sub, id);
  }

  @Get('analytics')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.PRINCIPAL, Role.INTERNAL_AUDITOR, Role.PLATFORM_OWNER)
  analytics(@Req() req: { user: JwtPayload }) {
    return this.storage.getAnalytics(req.user.institutionId);
  }
}
