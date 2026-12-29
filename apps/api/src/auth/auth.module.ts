import { CollegesController } from './colleges.controller';
import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { PrismaService } from '../prisma/prisma.service';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';

@Global()
@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-min-32-chars!!',
    }),
  ],
  providers: [AuthService, AuthRepository, PrismaService, JwtCookieAuthGuard],
  controllers: [AuthController, CollegesController],
  exports: [JwtModule, PrismaService, JwtCookieAuthGuard],
})
export class AuthModule {}
