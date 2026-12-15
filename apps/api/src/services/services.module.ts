import { Module } from '@nestjs/common';
import { StudentServicesService } from './services.service';
import { StudentServicesController } from './services.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  providers: [StudentServicesService, PrismaService],
  controllers: [StudentServicesController],
})
export class StudentServicesModule {}
