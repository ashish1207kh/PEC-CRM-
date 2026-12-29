import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PublicBrandingController, TenantBrandingController } from './branding.controller';
import { BrandingService } from './branding.service';

@Module({
  controllers: [PublicBrandingController, TenantBrandingController],
  providers: [BrandingService, PrismaService],
  exports: [BrandingService],
})
export class BrandingModule {}
