import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { AttemptAnswer } from '../attempts/entities/attempt-answer.entity';
import { Attempt } from '../attempts/entities/attempt.entity';
import { InitialSchema1720785600000 } from '../database/migrations/1720785600000-InitialSchema';
import { QuizLifecycle1720785700000 } from '../database/migrations/1720785700000-QuizLifecycle';
import { AttemptLifecycle1720785800000 } from '../database/migrations/1720785800000-AttemptLifecycle';
import { Question } from '../quizzes/entities/question.entity';
import { Quiz } from '../quizzes/entities/quiz.entity';
import { User } from '../users/entities/user.entity';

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
    entities: [User, Quiz, Question, Attempt, AttemptAnswer],
    migrations: [
      InitialSchema1720785600000,
      QuizLifecycle1720785700000,
      AttemptLifecycle1720785800000,
    ],
    migrationsRun: true,
    synchronize: false,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  };
}
