import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ENV_FILE_PATHS } from './config/env-files';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { ImportModule } from './import/import.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ENV_FILE_PATHS,
      validate: validateEnv,
    }),
    DatabaseModule,
    AuthModule,
    UsersModule,
    CatalogModule,
    ProductsModule,
    ImportModule,
  ],
  providers: [
    // Se registran como providers (y no en main.ts) para que también apliquen
    // en las pruebas que levantan el AppModule.
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
