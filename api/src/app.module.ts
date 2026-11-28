import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { appConfigModule } from './config/app-config.module';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { ImportModule } from './import/import.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    appConfigModule(),
    DatabaseModule,
    AuthModule,
    UsersModule,
    CatalogModule,
    ProductsModule,
    ImportModule,
    HealthModule,
  ],
  providers: [
    // Se registran como providers (y no en main.ts) para que también apliquen
    // en las pruebas que levantan el AppModule.
    {
      provide: APP_PIPE,
      // stopAtFirstError: un solo mensaje por campo (p. ej. "upcCode es obligatorio").
      useValue: new ValidationPipe({
        whitelist: true,
        transform: true,
        stopAtFirstError: true,
      }),
    },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
