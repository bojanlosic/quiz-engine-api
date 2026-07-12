import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1720785600000 implements MigrationInterface {
  name = 'InitialSchema1720785600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "users_role_enum" AS ENUM ('admin', 'user')`,
    );
    await queryRunner.query(
      `CREATE TYPE "quizzes_status_enum" AS ENUM ('draft', 'published')`,
    );
    await queryRunner.query(
      `CREATE TYPE "attempts_status_enum" AS ENUM ('in_progress', 'submitted', 'expired')`,
    );
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "email" character varying(320) NOT NULL,
        "passwordHash" character varying NOT NULL,
        "role" "users_role_enum" NOT NULL DEFAULT 'user',
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "quizzes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "title" character varying(200) NOT NULL,
        "description" text,
        "status" "quizzes_status_enum" NOT NULL DEFAULT 'draft',
        "timeLimitSeconds" integer,
        CONSTRAINT "PK_quizzes_id" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_quizzes_time_limit" CHECK ("timeLimitSeconds" IS NULL OR "timeLimitSeconds" > 0)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "questions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "quizId" uuid NOT NULL,
        "questionText" text NOT NULL,
        "options" jsonb NOT NULL,
        "correctOptionIndex" integer NOT NULL,
        "position" integer NOT NULL,
        CONSTRAINT "PK_questions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_questions_quiz" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_questions_position" CHECK ("position" >= 0),
        CONSTRAINT "CHK_questions_correct_option" CHECK ("correctOptionIndex" >= 0),
        CONSTRAINT "CHK_questions_options_array" CHECK (jsonb_typeof("options") = 'array' AND jsonb_array_length("options") >= 2)
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_questions_quiz_position" ON "questions" ("quizId", "position")`,
    );
    await queryRunner.query(`
      CREATE TABLE "attempts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "userId" uuid NOT NULL,
        "quizId" uuid NOT NULL,
        "status" "attempts_status_enum" NOT NULL DEFAULT 'in_progress',
        "startedAt" timestamptz NOT NULL,
        "submittedAt" timestamptz,
        "score" integer,
        "totalQuestions" integer NOT NULL,
        CONSTRAINT "PK_attempts_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_attempts_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_attempts_quiz" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_attempts_score" CHECK ("score" IS NULL OR ("score" >= 0 AND "score" <= "totalQuestions")),
        CONSTRAINT "CHK_attempts_total" CHECK ("totalQuestions" > 0)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_attempts_user_created" ON "attempts" ("userId", "createdAt")`,
    );
    await queryRunner.query(`
      CREATE TABLE "attempt_answers" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "attemptId" uuid NOT NULL,
        "questionId" uuid NOT NULL,
        "selectedOptionIndex" integer NOT NULL,
        "isCorrect" boolean NOT NULL,
        CONSTRAINT "PK_attempt_answers_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_attempt_answers_attempt" FOREIGN KEY ("attemptId") REFERENCES "attempts"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_attempt_answers_question" FOREIGN KEY ("questionId") REFERENCES "questions"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_attempt_answers_selected_option" CHECK ("selectedOptionIndex" >= 0)
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_attempt_answers_attempt_question" ON "attempt_answers" ("attemptId", "questionId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "attempt_answers"`);
    await queryRunner.query(`DROP TABLE "attempts"`);
    await queryRunner.query(`DROP TABLE "questions"`);
    await queryRunner.query(`DROP TABLE "quizzes"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "attempts_status_enum"`);
    await queryRunner.query(`DROP TYPE "quizzes_status_enum"`);
    await queryRunner.query(`DROP TYPE "users_role_enum"`);
  }
}
