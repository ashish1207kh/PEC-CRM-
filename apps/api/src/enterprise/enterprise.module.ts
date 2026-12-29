import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CommunicationEngineService } from './communication-engine.service';
import {
  CommunicationsController,
  IdentityController,
  MediaAndPdfController,
  SystemGovernanceController,
} from './enterprise.controllers';
import { IdentityLifecycleService } from './identity-lifecycle.service';
import { MediaAndPdfService } from './media-pdf.service';

@Module({
  imports: [AuthModule],
  controllers: [
    IdentityController,
    CommunicationsController,
    MediaAndPdfController,
    SystemGovernanceController,
  ],
  providers: [
    CommunicationEngineService,
    IdentityLifecycleService,
    MediaAndPdfService,
  ],
  exports: [
    CommunicationEngineService,
    IdentityLifecycleService,
    MediaAndPdfService,
  ],
})
export class EnterpriseModule {}
