import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { toIsoUtc } from '../utils/iso-date';

interface ErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
}

/** Códigos de error de PostgreSQL que se traducen a errores del cliente. */
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';

/**
 * Formato único de error para toda la API.
 *
 * Decisión D-S4 (ia/planes/02-matriz-decisiones.md): al cliente nunca se le
 * devuelven stack traces, SQL ni detalles internos. Cada error lleva un
 * `errorId`; el detalle técnico se escribe en el log del servidor con ese mismo
 * id para que soporte lo localice.
 *
 * Se registra `request.path` (sin query string) para no escribir en los logs
 * credenciales enviadas por la URL (decisión D-S6).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const errorId = randomUUID();
    const body = this.sanitize(this.toErrorBody(exception), request);
    const where = `[${errorId}] ${request.method} ${request.path}`;

    if (body.statusCode >= 500) {
      this.logger.error(
        where,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else if (exception instanceof QueryFailedError) {
      this.logger.warn(`${where} -> ${body.statusCode}: ${exception.message}`);
    } else {
      this.logger.warn(`${where} -> ${body.statusCode}`);
    }

    response.status(body.statusCode).json({
      ...body,
      errorId,
      path: request.path,
      timestamp: toIsoUtc(new Date()),
    });
  }

  /**
   * Evita devolver la query string en el mensaje (puede contener credenciales,
   * p. ej. el login por GET). El 404 de rutas inexistentes de Nest
   * ("Cannot GET /ruta?x=y") se reemplaza por un mensaje propio, y cualquier
   * otra aparición de la URL completa se sustituye por la ruta sin query.
   */
  private sanitize(body: ErrorBody, request: Request): ErrorBody {
    const clean = (msg: string): string => {
      if (/^Cannot [A-Z]+ /.test(msg)) {
        return `No existe la ruta ${request.method} ${request.path}`;
      }
      return request.originalUrl === request.path
        ? msg
        : msg.split(request.originalUrl).join(request.path);
    };
    const message = Array.isArray(body.message)
      ? body.message.map(clean)
      : clean(body.message);
    return { ...body, message };
  }

  private toErrorBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        return { statusCode, error: exception.name, message: res };
      }
      const { error, message } = res as {
        error?: string;
        message?: string | string[];
      };
      return {
        statusCode,
        error: error ?? exception.name,
        message: message ?? exception.message,
      };
    }

    if (exception instanceof QueryFailedError) {
      const code = (exception.driverError as { code?: string } | undefined)
        ?.code;
      if (code === PG_UNIQUE_VIOLATION) {
        return {
          statusCode: HttpStatus.CONFLICT,
          error: 'Conflict',
          message: 'El registro ya existe',
        };
      }
      if (code === PG_FOREIGN_KEY_VIOLATION) {
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: 'El registro hace referencia a datos que no existen',
        };
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message:
        'Error interno del servidor. Comunique el errorId a soporte para su revisión.',
    };
  }
}
