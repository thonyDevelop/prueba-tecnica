import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: HealthService,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new HealthService(dataSource),
    },
  ],
})
export class HealthModule {}
