import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RbacModule } from '../rbac/rbac.module';
import { AcademicsController } from './academics.controller';
import { AcademicsService } from './academics.service';

@Module({
  imports: [RbacModule],
  providers: [AcademicsService, PrismaService],
  controllers: [AcademicsController],
  exports: [AcademicsService],
})
export class AcademicsModule {}
