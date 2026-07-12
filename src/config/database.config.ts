import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { InitialSchema1720785600000 } from '../database/migrations/1720785600000-InitialSchema';

export function databaseConfig(
  configService: ConfigService,
): TypeOrmModuleOptions {
  const useSsl = configService.getOrThrow<boolean>('DATABASE_SSL');

  return {
    type: 'postgres',
    host: configService.getOrThrow<string>('DATABASE_HOST'),
    port: configService.getOrThrow<number>('DATABASE_PORT'),
    username: configService.getOrThrow<string>('DATABASE_USER'),
    password: configService.getOrThrow<string>('DATABASE_PASSWORD'),
    database: configService.getOrThrow<string>('DATABASE_NAME'),
    autoLoadEntities: true,
    migrations: [InitialSchema1720785600000],
    migrationsRun: true,
    synchronize: false,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  };
}
