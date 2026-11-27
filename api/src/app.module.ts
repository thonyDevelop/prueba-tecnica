import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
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
})
export class AppModule {}
