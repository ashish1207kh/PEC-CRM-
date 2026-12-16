import { Body, Controller, Ip, Post } from '@nestjs/common';
import { CrmService, EnquiryInputDto } from './crm.service';

@Controller('public')
export class PublicCrmController {
  constructor(private crm: CrmService) {}

  @Post('enquiry')
  submitEnquiry(@Body() body: EnquiryInputDto & { institutionCode?: string }, @Ip() ip: string) {
    return this.crm.submitPublicEnquiry(body.institutionCode || 'PEC01', body, ip || 'unknown');
  }
}
