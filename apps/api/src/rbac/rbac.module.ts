import { Global, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RbacController } from './rbac.controller';
import { RbacService } from './rbac.service';
import { ScopeResolverService } from './scope.service';

@Global()
@Module({
  controllers: [RbacController],
  providers: [PrismaService, RbacService, ScopeResolverService],
  exports: [PrismaService, RbacService, ScopeResolverService],
})
export class RbacModule {}
