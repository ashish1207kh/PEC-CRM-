import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { BrandDraftDto, BrandingService } from './branding.service';

@Controller('public/branding')
export class PublicBrandingController {
  constructor(private branding: BrandingService) {}

  @Get(':code')
  getByCode(@Param('code') code: string) {
    return this.branding.getPublicBrandByCode(code);
  }
}

@Controller('branding')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class TenantBrandingController {
  constructor(private branding: BrandingService) {}

  @Get('current')
  @Roles(...Object.values(Role))
  getCurrent(@Req() req: { user: JwtPayload }) {
    return this.branding.getCurrentBrandingAdmin(req.user.institutionId);
  }

  @Patch('draft')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  saveDraft(@Req() req: { user: JwtPayload }, @Body() body: BrandDraftDto) {
    return this.branding.saveDraft(req.user, body);
  }

  @Post('publish')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  publish(@Req() req: { user: JwtPayload }, @Body() body?: BrandDraftDto) {
    return this.branding.publishBranding(req.user, body);
  }

  @Post('rollback/:revisionId')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  rollback(@Req() req: { user: JwtPayload }, @Param('revisionId') revisionId: string) {
    return this.branding.rollbackBranding(req.user, revisionId);
  }
}
