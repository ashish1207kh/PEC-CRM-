import { Controller, Get, Global, Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { APP_VERSION } from '@campusone/shared-types';
import { AuthModule } from './auth/auth.module';
import { SetupModule } from './setup/setup.module';
import { CrmModule } from './crm/crm.module';
import { CollegeModule } from './college/college.module';
import { AttendanceModule } from './attendance/attendance.module';
import { MarksModule } from './marks/marks.module';
import { StudentServicesModule } from './services/services.module';
import { RbacModule } from './rbac/rbac.module';
import { PolicyModule } from './policy/policy.module';
import { OperationsModule } from './operations/operations.module';
import { StorageModule } from './storage/storage.module';
import { ChangeRequestsModule } from './requests/requests.module';
import { MarketingModule } from './marketing/marketing.module';
import { GrcModule } from './grc/grc.module';
import { AcademicsModule } from './academics/academics.module';
import { EnterpriseModule } from './enterprise/enterprise.module';
import { SaasModule } from './saas/saas.module';
import { BrandingModule } from './branding/branding.module';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './common/redis/redis.service';

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
class RedisGlobalModule {}

@Controller('health')
class HealthController {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  @Get()
  async check() {
    let database: 'ok' | 'error' = 'error';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = 'ok';
    } catch {
      database = 'error';
    }

    const redis = await this.redis.ping();

    let aiEngine: 'ok' | 'not_configured' | 'error' = 'not_configured';
    const aiBase =
      process.env.AI_ENGINE_URL?.trim().replace(/\/+$/, '') ||
      process.env.CAMPUS_SHEET_ENDPOINT?.trim().replace(/\/process-sheet\/?$/, '');
    if (aiBase) {
      try {
        const res = await fetch(`${aiBase}/health`, { signal: AbortSignal.timeout(1500) });
        aiEngine = res.ok ? 'ok' : 'error';
      } catch {
        aiEngine = 'error';
      }
    }

    return {
      status: database === 'ok' ? 'ok' : 'degraded',
      service: 'campusone-api',
      version: APP_VERSION,
      checks: { database, redis, aiEngine },
    };
  }
}

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 200 }]),
    RedisGlobalModule,
    RbacModule,
    PolicyModule,
    AuthModule,
    SetupModule,
    CrmModule,
    MarketingModule,
    CollegeModule,
    AttendanceModule,
    MarksModule,
    StudentServicesModule,
    OperationsModule,
    StorageModule,
    ChangeRequestsModule,
    GrcModule,
    AcademicsModule,
    EnterpriseModule,
    SaasModule,
    BrandingModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
