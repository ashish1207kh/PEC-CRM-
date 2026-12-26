import { Controller, Get, Query } from '@nestjs/common';
import { SetupService } from './setup.service';

@Controller('setup')
export class PublicProfileController {
  constructor(private setup: SetupService) {}

  @Get('public-profile')
  getPublicProfile(@Query('institutionCode') institutionCode?: string) {
    return this.setup.getPublicProfile(institutionCode || 'PEC01');
  }

  @Get('public-content')
  getPublicContent(@Query('institutionCode') institutionCode?: string) {
    return this.setup.getPublicContent(institutionCode || 'PEC01');
  }
}
