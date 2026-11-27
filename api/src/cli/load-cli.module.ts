import { Module } from '@nestjs/common';
import { appConfigModule } from '../config/app-config.module';
import { DatabaseModule } from '../database/database.module';
import { ImportModule } from '../import/import.module';

/**
 * Contexto mínimo para `npm run db:load`: configuración, base de datos e
 * importador. No carga AuthModule, así que la carga funciona sin JWT_SECRET y
 * no depende de la autenticación.
 */
@Module({
  imports: [appConfigModule(), DatabaseModule, ImportModule],
})
export class LoadCliModule {}
