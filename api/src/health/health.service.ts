import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

export type HealthIndicator =
  { status: 'up' } | { status: 'down'; message: string };

/** Formato compatible con @nestjs/terminus (criterio E2), sin la dependencia. */
export interface HealthReport {
  status: 'ok' | 'error';
  info: Record<string, HealthIndicator>;
  error: Record<string, HealthIndicator>;
  details: Record<string, HealthIndicator>;
}

/** Tiempo máximo que se espera a PostgreSQL antes de declararlo caído. */
export const HEALTH_DB_TIMEOUT_MS = 3000;

/** Mensaje público genérico: nunca se expone el error real de PostgreSQL. */
export const DB_DOWN_MESSAGE = 'La base de datos no está disponible';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly dataSource: DataSource,
    // Inyectable solo para que las pruebas no esperen 3 s.
    private readonly timeoutMs: number = HEALTH_DB_TIMEOUT_MS,
  ) {}

  async check(): Promise<HealthReport> {
    const database = await this.checkDatabase();
    const up = database.status === 'up';
    return {
      status: up ? 'ok' : 'error',
      info: up ? { database } : {},
      error: up ? {} : { database },
      details: { database },
    };
  }

  /**
   * SELECT 1 por el DataSource existente, acotado por un timeout propio. Si
   * vence, la consulta puede seguir en el pool hasta que el driver la resuelva;
   * no se cambia la configuración global del pool solo para este endpoint.
   */
  private async checkDatabase(): Promise<HealthIndicator> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`SELECT 1 superó ${this.timeoutMs} ms`)),
        this.timeoutMs,
      );
    });
    try {
      await Promise.race([this.dataSource.query('SELECT 1'), timeout]);
      return { status: 'up' };
    } catch (err) {
      // Solo el mensaje (sin stack), y sin credenciales si incluyera una URL.
      const detail = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `PostgreSQL no responde: ${detail.replace(/\/\/[^@/\s]+@/g, '//***@')}`,
      );
      return { status: 'down', message: DB_DOWN_MESSAGE };
    } finally {
      clearTimeout(timer);
    }
  }
}
