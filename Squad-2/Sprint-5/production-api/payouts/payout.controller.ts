import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ScannerServiceGuard } from '../common/guards/scanner-service.guard';
import { PayoutService } from './payout.service';

@Controller('internal/ticket-payouts')
@UseGuards(ScannerServiceGuard)
export class PayoutController {
  constructor(private readonly payouts: PayoutService) {}

  /** Internal service-to-service endpoint. Only accepts a persisted scan event ID. */
  @Post('disburse')
  @HttpCode(HttpStatus.OK)
  disburse(@Body() body: { scan_event_id?: unknown }) {
    return this.payouts.disburseScannedTicket({
      scan_event_id: typeof body?.scan_event_id === 'string' ? body.scan_event_id : '',
    });
  }
}
