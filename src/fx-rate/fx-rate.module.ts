import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { FxRateService } from './fx-rate.service';

@Module({
  imports: [HttpModule],
  providers: [FxRateService],
  exports: [FxRateService],
})
export class FxRateModule {}
