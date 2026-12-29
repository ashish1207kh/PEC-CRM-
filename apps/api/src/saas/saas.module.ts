import { Global, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlatformSaasController,
  PublicSaasController,
  SaasWebhookController,
  TenantSelfServiceController,
} from './saas.controller';
import { SaasService } from './saas.service';

@Global()
@Module({
  providers: [SaasService, PrismaService],
  controllers: [
    PublicSaasController,
    PlatformSaasController,
    TenantSelfServiceController,
    SaasWebhookController,
  ],
  exports: [SaasService],
})
export class SaasModule {}
