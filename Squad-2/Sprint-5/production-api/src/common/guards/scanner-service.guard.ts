import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

/** Protects internal payout operations with a shared service credential.
 * Configure SCANNER_SERVICE_TOKEN in the secret manager, never in source control.
 */
@Injectable()
export class ScannerServiceGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const configured = process.env.SCANNER_SERVICE_TOKEN;
    if (!configured || configured.length < 32) {
      throw new ServiceUnavailableException('SCANNER_AUTH_NOT_CONFIGURED');
    }

    const request = context.switchToHttp().getRequest<{ headers?: Record<string, string | string[] | undefined> }>();
    const authorization = request.headers?.authorization;
    const supplied = typeof authorization === 'string' && authorization.startsWith('Bearer ')
      ? authorization.slice(7)
      : '';

    const expectedBuffer = Buffer.from(configured, 'utf8');
    const suppliedBuffer = Buffer.from(supplied, 'utf8');
    if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
      throw new UnauthorizedException('SCANNER_AUTH_REQUIRED');
    }
    return true;
  }
}
