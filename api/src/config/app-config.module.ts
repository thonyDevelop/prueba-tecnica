import { ConfigModule } from '@nestjs/config';
import { ENV_FILE_PATHS } from './env-files';
import { validateEnv } from './env.validation';

/**
 * ConfigModule compartido por la API (AppModule) y por el CLI de carga
 * (LoadCliModule), para que ambos lean y validen el entorno igual.
 */
export const appConfigModule = () =>
  ConfigModule.forRoot({
    isGlobal: true,
    cache: true,
    envFilePath: ENV_FILE_PATHS,
    validate: validateEnv,
  });
