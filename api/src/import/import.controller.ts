import {
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public.decorator';
import { ImportFailedError } from './import.errors';
import { ImportService, ImportSummary } from './import.service';

/**
 * POST /load: carga inicial expuesta como endpoint (opcional según el enunciado, §9).
 *
 * Decisión D-S12: está desactivado por defecto. Si LOAD_ENDPOINT_ENABLED no es
 * 'true', responde 404 igual que una ruta inexistente. El archivo es siempre el
 * CSV_PATH configurado: la petición no puede indicar una ruta. El enunciado pide
 * que funcione sin token, por eso es una excepción @Public() al guard JWT global
 * (riesgo documentado en D-S12: quien alcance la API con el endpoint habilitado
 * puede disparar una carga; es idempotente y no acepta rutas).
 */
@Controller('load')
export class ImportController {
  constructor(
    private readonly importService: ImportService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  async load(): Promise<ImportSummary> {
    if (this.config.get<string>('LOAD_ENDPOINT_ENABLED') !== 'true') {
      throw new NotFoundException('No existe la ruta POST /load');
    }
    try {
      return await this.importService.importFile(
        this.config.getOrThrow<string>('CSV_PATH'),
      );
    } catch (error) {
      if (error instanceof ImportFailedError) {
        throw new UnprocessableEntityException(error.message);
      }
      throw error;
    }
  }
}
