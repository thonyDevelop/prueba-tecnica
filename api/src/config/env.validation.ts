import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';

/**
 * Variables de entorno que la API necesita en esta etapa.
 * Las que tienen valor por defecto son opcionales en el .env.
 */
export class EnvironmentVariables {
  @IsIn(['development', 'production', 'test'])
  NODE_ENV: string = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL debe ser una cadena de conexión postgresql://',
  })
  DATABASE_URL!: string;

  /** '*' o lista separada por comas de orígenes permitidos. */
  @IsString()
  @IsNotEmpty()
  CORS_ORIGIN: string = '*';

  /** CSV de la carga inicial, relativo al directorio desde el que se ejecuta la API (api/). */
  @IsString()
  @IsNotEmpty()
  CSV_PATH: string = '../data/productos.csv';

  /**
   * Habilita POST /load (decisión D-S12). Está desactivado por defecto; el
   * mecanismo principal de carga es `npm run db:load`.
   */
  @IsIn(['true', 'false'])
  LOAD_ENDPOINT_ENABLED: string = 'false';
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `- ${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('\n');
    throw new Error(`Variables de entorno inválidas:\n${details}`);
  }
  return validated;
}
