import { Module } from '@nestjs/common';
import { SetupService } from './setup.service';
import { SetupController } from './setup.controller';
import { PublicProfileController } from './public-profile.controller';

@Module({
  providers: [SetupService],
  controllers: [SetupController, PublicProfileController],
  exports: [SetupService],
})
export class SetupModule {}
