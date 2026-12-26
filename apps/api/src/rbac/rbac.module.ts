import { Global, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';
import { PolicyEngineService } from './policy-engine.service';
import { RbacController } from './rbac.controller';
import { RbacService } from './rbac.service';
import { ScopeResolverService } from './scope.service';

@Global()
@Module({
  controllers: [RbacController],
  providers: [PrismaService, AuditService, RbacService, ScopeResolverService, PolicyEngineService],
  exports: [PrismaService, AuditService, RbacService, ScopeResolverService, PolicyEngineService],
})
export class RbacModule {}
