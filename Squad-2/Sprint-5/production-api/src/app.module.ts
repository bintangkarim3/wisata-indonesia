import { Module } from '@nestjs/common';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { ReservationsController } from './reservations/reservations.controller';
import { ReservationsService } from './reservations/reservations.service';
import { HealthController } from './health.controller';
import { PayoutController } from './payouts/payout.controller';
import { PayoutService } from './payouts/payout.service';
import { ScannerServiceGuard } from './common/guards/scanner-service.guard';

@Module({
  imports: [InfrastructureModule],
  controllers: [HealthController, ReservationsController, PayoutController],
  providers: [ReservationsService, PayoutService, ScannerServiceGuard],
})
export class AppModule {}
