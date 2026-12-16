import { Module } from '@nestjs/common';
import { CrmService } from './crm.service';
import { CrmController } from './crm.controller';
import { PublicCrmController } from './public-crm.controller';

@Module({
  providers: [CrmService],
  controllers: [CrmController, PublicCrmController],
})
export class CrmModule {}
