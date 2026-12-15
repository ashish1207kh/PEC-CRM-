import { Module } from '@nestjs/common';
import { ChangeRequestsController } from './requests.controller';
import { ChangeRequestsService } from './requests.service';

@Module({
  controllers: [ChangeRequestsController],
  providers: [ChangeRequestsService],
  exports: [ChangeRequestsService],
})
export class ChangeRequestsModule {}
