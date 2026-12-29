import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { computeContrastRatio, generateBrandCssVariables, TenantBrandConfig } from '@campusone/branding';
import { JwtPayload } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';

const HEX_RE = /^#[0-9a-f]{6}$/i;
const IMAGE_DATA_RE = /^data:image\/(png;base64,[A-Za-z0-9+/]+=*|webp;base64,[A-Za-z0-9+/]+=*|jpeg;base64,[A-Za-z0-9+/]+=*|svg\+xml;(utf8,.*|base64,[A-Za-z0-9+/]+=*))$/i;

export interface BrandDraftDto {
  institutionName?: string;
  shortName?: string;
  tagline?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  logoDataUrl?: string | null;
  darkLogoDataUrl?: string | null;
  faviconUrl?: string | null;
  loginBgStyle?: string | null;
  welcomeMessage?: string | null;
  websiteUrl?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  address?: string | null;
  universityAffiliation?: string | null;
  accreditationDetails?: string | null;
  emailHeader?: string | null;
  emailSignature?: string | null;
  invoiceHeader?: string | null;
  receiptHeader?: string | null;
  certificateHeader?: string | null;
  certFooter?: string | null;
  idCardBranding?: string | null;
  mobileBranding?: string | null;
  publishNote?: string;
}

@Injectable()
export class BrandingService {
  constructor(private prisma: PrismaService) {}

  private validateDraft(dto: BrandDraftDto) {
    if (dto.primaryColor !== undefined && !HEX_RE.test(dto.primaryColor)) {
      throw new BadRequestException('Primary colour must be a 6-digit hex code like #981A1E');
    }
    if (dto.secondaryColor !== undefined && !HEX_RE.test(dto.secondaryColor)) {
      throw new BadRequestException('Secondary colour must be a 6-digit hex code');
    }
    if (dto.accentColor !== undefined && !HEX_RE.test(dto.accentColor)) {
      throw new BadRequestException('Accent colour must be a 6-digit hex code');
    }
    for (const [label, val] of [
      ['Logo', dto.logoDataUrl],
      ['Dark logo', dto.darkLogoDataUrl],
      ['Favicon', dto.faviconUrl],
    ] as const) {
      if (val !== undefined && val !== null && val !== '') {
        if (val.length > 90000) throw new BadRequestException(`${label} payload exceeds 90 KB limit`);
        if (!val.startsWith('/') && !IMAGE_DATA_RE.test(val)) {
          throw new BadRequestException(`${label} must be a local path or PNG/WEBP/JPEG/SVG data URL`);
        }
      }
    }
  }

  async getPublicBrandByCode(rawCode: string): Promise<TenantBrandConfig & { cssVariables: Record<string, string>; isDemo: boolean }> {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code) throw new NotFoundException('College code is required');

    const inst = await this.prisma.institution.findUnique({
      where: { code },
      select: {
        id: true,
        code: true,
        name: true,
        subtitle: true,
        accreditation: true,
        address: true,
        phone: true,
        email: true,
        website: true,
        brandColor: true,
        brandLogo: true,
        isActive: true,
        isDemo: true,
      },
    });
    if (!inst || !inst.isActive) throw new NotFoundException('Institution not found');

    const tb = await this.prisma.withTenant(inst.id, (tx) =>
      tx.tenantBranding.findUnique({ where: { institutionId: inst.id } }),
    );

    const config: TenantBrandConfig = {
      code: inst.code,
      institutionName: inst.name,
      shortName: tb?.shortName || inst.code,
      logoDataUrl: tb?.logoDataUrl || inst.brandLogo || null,
      darkLogoDataUrl: tb?.darkLogoDataUrl || tb?.logoDataUrl || inst.brandLogo || null,
      faviconUrl: tb?.faviconUrl || tb?.logoDataUrl || inst.brandLogo || null,
      loginBgStyle: tb?.loginBgStyle || null,
      primaryColor: tb?.primaryColor || inst.brandColor || '#981A1E',
      secondaryColor: tb?.secondaryColor || '#555555',
      accentColor: tb?.accentColor || '#EB8240',
      welcomeMessage: tb?.welcomeMessage || tb?.tagline || inst.subtitle || null,
      websiteUrl: inst.website || null,
      supportEmail: tb?.supportEmail || inst.email || null,
      supportPhone: tb?.supportPhone || inst.phone || null,
      address: tb?.address || inst.address || null,
      universityAffiliation: tb?.universityAffiliation || inst.subtitle || null,
      accreditationDetails: tb?.accreditationDetails || inst.accreditation || null,
      emailSignature: tb?.emailSignature || `${inst.name} • Powered by Campusone`,
      invoiceHeader: tb?.invoiceHeader || inst.name,
      receiptHeader: tb?.receiptHeader || inst.name,
      certificateHeader: tb?.certificateHeader || inst.name,
      idCardBranding: tb?.idCardBranding || inst.name,
      mobileBranding: tb?.mobileBranding || tb?.shortName || inst.code,
      revisionNumber: tb?.revisionNumber || 1,
    };

    return {
      ...config,
      isDemo: inst.isDemo,
      cssVariables: generateBrandCssVariables(config),
    };
  }

  async getCurrentBrandingAdmin(institutionId: string) {
    const inst = await this.prisma.institution.findUnique({
      where: { id: institutionId },
      select: {
        id: true,
        code: true,
        name: true,
        subtitle: true,
        accreditation: true,
        address: true,
        phone: true,
        email: true,
        website: true,
        brandColor: true,
        brandLogo: true,
      },
    });
    if (!inst) throw new NotFoundException('Institution not found');

    const [tb, revisions] = await this.prisma.withTenant(institutionId, async (tx) => {
      const b = await tx.tenantBranding.findUnique({ where: { institutionId } });
      const revs = await tx.tenantBrandingRevision.findMany({
        where: { institutionId },
        orderBy: { revisionNumber: 'desc' },
        take: 15,
      });
      return [b, revs] as const;
    });

    const primary = tb?.primaryColor || inst.brandColor || '#981A1E';
    const contrastWithWhite = computeContrastRatio(primary, '#FFFFFF');
    const contrastOnLightBg = computeContrastRatio(primary, '#F8FAFC');

    return {
      published: {
        code: inst.code,
        institutionName: inst.name,
        shortName: tb?.shortName || inst.code,
        tagline: tb?.tagline || inst.subtitle || '',
        primaryColor: primary,
        secondaryColor: tb?.secondaryColor || '#555555',
        accentColor: tb?.accentColor || '#EB8240',
        logoDataUrl: tb?.logoDataUrl || inst.brandLogo || '',
        darkLogoDataUrl: tb?.darkLogoDataUrl || '',
        faviconUrl: tb?.faviconUrl || '',
        loginBgStyle: tb?.loginBgStyle || '',
        welcomeMessage: tb?.welcomeMessage || inst.subtitle || '',
        websiteUrl: inst.website || '',
        supportEmail: tb?.supportEmail || inst.email || '',
        supportPhone: tb?.supportPhone || inst.phone || '',
        address: tb?.address || inst.address || '',
        universityAffiliation: tb?.universityAffiliation || inst.subtitle || '',
        accreditationDetails: tb?.accreditationDetails || inst.accreditation || '',
        emailHeader: tb?.emailHeader || '',
        emailSignature: tb?.emailSignature || '',
        invoiceHeader: tb?.invoiceHeader || '',
        receiptHeader: tb?.receiptHeader || '',
        certificateHeader: tb?.certificateHeader || '',
        certFooter: tb?.certFooter || '',
        idCardBranding: tb?.idCardBranding || '',
        mobileBranding: tb?.mobileBranding || '',
        revisionNumber: tb?.revisionNumber || 1,
      },
      draft: (tb?.draftJson as Record<string, unknown> | null) || null,
      contrastCheck: {
        primaryOnWhite: contrastWithWhite,
        primaryOnSurface: contrastOnLightBg,
        wcagAaButtonPass: contrastWithWhite >= 4.5,
      },
      revisions,
    };
  }

  async saveDraft(actor: JwtPayload, dto: BrandDraftDto) {
    this.validateDraft(dto);
    return this.prisma.withTenant(actor.institutionId, async (tx) => {
      const existing = await tx.tenantBranding.findUnique({ where: { institutionId: actor.institutionId } });
      const mergedDraft = {
        ...((existing?.draftJson as Record<string, unknown> | null) || {}),
        ...dto,
        savedAt: new Date().toISOString(),
        savedBy: actor.email,
      };
      await tx.tenantBranding.upsert({
        where: { institutionId: actor.institutionId },
        update: { draftJson: mergedDraft as object },
        create: {
          institutionId: actor.institutionId,
          primaryColor: dto.primaryColor || '#981A1E',
          secondaryColor: dto.secondaryColor || '#555555',
          accentColor: dto.accentColor || '#EB8240',
          draftJson: mergedDraft as object,
        },
      });
      return { saved: true, draft: mergedDraft };
    });
  }

  async publishBranding(actor: JwtPayload, dto?: BrandDraftDto) {
    if (dto) this.validateDraft(dto);

    return this.prisma.withTenant(actor.institutionId, async (tx) => {
      const existing = await tx.tenantBranding.findUnique({ where: { institutionId: actor.institutionId } });
      const inst = await tx.institution.findUnique({ where: { id: actor.institutionId } });
      if (!inst) throw new NotFoundException('Institution not found');

      const draft = (existing?.draftJson as BrandDraftDto | null) || {};
      const payload: BrandDraftDto = { ...draft, ...(dto || {}) };
      this.validateDraft(payload);

      const nextRev = (existing?.revisionNumber || 1) + 1;
      const primaryColor = payload.primaryColor || existing?.primaryColor || inst.brandColor || '#981A1E';
      const logoDataUrl = payload.logoDataUrl !== undefined ? payload.logoDataUrl : (existing?.logoDataUrl || inst.brandLogo || null);
      const institutionName = payload.institutionName?.trim() || inst.name;

      await tx.institution.update({
        where: { id: actor.institutionId },
        data: {
          name: institutionName,
          brandColor: primaryColor,
          brandLogo: logoDataUrl,
          ...(payload.welcomeMessage !== undefined ? { subtitle: payload.welcomeMessage } : {}),
          ...(payload.supportEmail !== undefined ? { email: payload.supportEmail } : {}),
          ...(payload.supportPhone !== undefined ? { phone: payload.supportPhone } : {}),
          ...(payload.address !== undefined ? { address: payload.address } : {}),
          ...(payload.websiteUrl !== undefined ? { website: payload.websiteUrl } : {}),
          ...(payload.accreditationDetails !== undefined ? { accreditation: payload.accreditationDetails } : {}),
        },
      });

      const updated = await tx.tenantBranding.upsert({
        where: { institutionId: actor.institutionId },
        update: {
          ...(payload.shortName !== undefined ? { shortName: payload.shortName } : {}),
          ...(payload.tagline !== undefined ? { tagline: payload.tagline } : {}),
          primaryColor,
          ...(payload.secondaryColor !== undefined ? { secondaryColor: payload.secondaryColor } : {}),
          ...(payload.accentColor !== undefined ? { accentColor: payload.accentColor } : {}),
          logoDataUrl,
          ...(payload.darkLogoDataUrl !== undefined ? { darkLogoDataUrl: payload.darkLogoDataUrl } : {}),
          ...(payload.faviconUrl !== undefined ? { faviconUrl: payload.faviconUrl } : {}),
          ...(payload.loginBgStyle !== undefined ? { loginBgStyle: payload.loginBgStyle } : {}),
          ...(payload.welcomeMessage !== undefined ? { welcomeMessage: payload.welcomeMessage } : {}),
          ...(payload.supportEmail !== undefined ? { supportEmail: payload.supportEmail } : {}),
          ...(payload.supportPhone !== undefined ? { supportPhone: payload.supportPhone } : {}),
          ...(payload.address !== undefined ? { address: payload.address } : {}),
          ...(payload.universityAffiliation !== undefined ? { universityAffiliation: payload.universityAffiliation } : {}),
          ...(payload.accreditationDetails !== undefined ? { accreditationDetails: payload.accreditationDetails } : {}),
          ...(payload.emailHeader !== undefined ? { emailHeader: payload.emailHeader } : {}),
          ...(payload.emailSignature !== undefined ? { emailSignature: payload.emailSignature } : {}),
          ...(payload.invoiceHeader !== undefined ? { invoiceHeader: payload.invoiceHeader } : {}),
          ...(payload.receiptHeader !== undefined ? { receiptHeader: payload.receiptHeader } : {}),
          ...(payload.certificateHeader !== undefined ? { certificateHeader: payload.certificateHeader } : {}),
          ...(payload.certFooter !== undefined ? { certFooter: payload.certFooter } : {}),
          ...(payload.idCardBranding !== undefined ? { idCardBranding: payload.idCardBranding } : {}),
          ...(payload.mobileBranding !== undefined ? { mobileBranding: payload.mobileBranding } : {}),
          revisionNumber: nextRev,
          draftJson: null as unknown as object,
        },
        create: {
          institutionId: actor.institutionId,
          shortName: payload.shortName || inst.code,
          tagline: payload.tagline || inst.subtitle || null,
          primaryColor,
          secondaryColor: payload.secondaryColor || '#555555',
          accentColor: payload.accentColor || '#EB8240',
          logoDataUrl,
          welcomeMessage: payload.welcomeMessage || inst.subtitle || null,
          revisionNumber: nextRev,
        },
      });

      const snapshot = {
        institutionName,
        shortName: updated.shortName,
        tagline: updated.tagline,
        primaryColor: updated.primaryColor,
        secondaryColor: updated.secondaryColor,
        accentColor: updated.accentColor,
        logoDataUrl: updated.logoDataUrl,
        darkLogoDataUrl: updated.darkLogoDataUrl,
        faviconUrl: updated.faviconUrl,
        loginBgStyle: updated.loginBgStyle,
        welcomeMessage: updated.welcomeMessage,
        supportEmail: updated.supportEmail,
        supportPhone: updated.supportPhone,
        address: updated.address,
        universityAffiliation: updated.universityAffiliation,
        accreditationDetails: updated.accreditationDetails,
        emailHeader: updated.emailHeader,
        emailSignature: updated.emailSignature,
        invoiceHeader: updated.invoiceHeader,
        receiptHeader: updated.receiptHeader,
        certificateHeader: updated.certificateHeader,
        certFooter: updated.certFooter,
        idCardBranding: updated.idCardBranding,
        mobileBranding: updated.mobileBranding,
      };

      await tx.tenantBrandingRevision.create({
        data: {
          institutionId: actor.institutionId,
          revisionNumber: nextRev,
          snapshotJson: snapshot as object,
          publishedById: actor.sub,
          note: payload.publishNote?.trim() || `Published revision v${nextRev}`,
        },
      });

      await tx.auditLog.create({
        data: {
          institutionId: actor.institutionId,
          actorId: actor.sub,
          action: 'BRANDING_PUBLISHED',
          entity: 'TenantBranding',
          entityId: updated.id,
          metadata: { revisionNumber: nextRev, primaryColor },
        },
      });

      return { published: true, revisionNumber: nextRev, branding: updated };
    });
  }

  async rollbackBranding(actor: JwtPayload, revisionId: string) {
    const rev = await this.prisma.withTenant(actor.institutionId, (tx) =>
      tx.tenantBrandingRevision.findFirst({ where: { id: revisionId, institutionId: actor.institutionId } }),
    );
    if (!rev) throw new NotFoundException('Branding revision not found');
    const snap = (rev.snapshotJson || {}) as BrandDraftDto;
    return this.publishBranding(actor, {
      ...snap,
      publishNote: `Rolled back to revision v${rev.revisionNumber}`,
    });
  }
}
