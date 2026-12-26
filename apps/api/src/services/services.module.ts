import { CampChampController } from './campchamp.controller';
import { AttendanceService } from '../attendance/attendance.service';
import { Module } from '@nestjs/common';
import { StudentServicesService } from './services.service';
import { StudentServicesController } from './services.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  providers: [AttendanceService, StudentServicesService, PrismaService],
  controllers: [CampChampController, StudentServicesController],
})
export class StudentServicesModule {}
