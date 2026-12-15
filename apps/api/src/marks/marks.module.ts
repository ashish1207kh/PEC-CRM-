import { Module } from '@nestjs/common';
import { MarksService } from './marks.service';
import { MarksController } from './marks.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  providers: [MarksService, PrismaService],
  controllers: [MarksController],
})
export class MarksModule {}
