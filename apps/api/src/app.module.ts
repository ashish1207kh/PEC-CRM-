import { Controller, Get, Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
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

@Controller('health')
class HealthController {
  @Get()
  check() {
    return { status: 'ok', service: 'campusone-api' };
  }
}

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 200 }]),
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
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
