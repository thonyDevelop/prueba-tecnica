import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { HealthReport, HealthService } from './health.service';

/**
 * GET /health (HU-E2). Público: lo consulta el healthcheck de Docker sin token.
 * 200 si PostgreSQL responde; 503 si no. El 503 se fija en la respuesta (y no
 * con una excepción) para que AllExceptionsFilter no reemplace el formato.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Public()
  @Get()
  async check(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthReport> {
    const report = await this.health.check();
    res.status(
      report.status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE,
    );
    return report;
  }
}
