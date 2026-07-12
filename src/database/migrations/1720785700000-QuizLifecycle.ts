import { MigrationInterface, QueryRunner } from 'typeorm';

export class QuizLifecycle1720785700000 implements MigrationInterface {
  name = 'QuizLifecycle1720785700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "quizzes_status_enum" ADD VALUE IF NOT EXISTS 'deleted'`,
    );
    await queryRunner.query(`
      ALTER TABLE "questions"
      ADD CONSTRAINT "CHK_questions_correct_option_in_range"
      CHECK ("correctOptionIndex" < jsonb_array_length("options"))
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_attempts_quiz_id" ON "attempts" ("quizId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_quizzes_status_created_id" ON "quizzes" ("status", "createdAt", "id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_quizzes_status_created_id"`);
    await queryRunner.query(`DROP INDEX "IDX_attempts_quiz_id"`);
    await queryRunner.query(`
      ALTER TABLE "questions"
      DROP CONSTRAINT "CHK_questions_correct_option_in_range"
    `);
    await queryRunner.query(
      `ALTER TABLE "quizzes" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "quizzes" ALTER COLUMN "status" TYPE text USING "status"::text`,
    );
    await queryRunner.query(
      `UPDATE "quizzes" SET "status" = 'draft' WHERE "status" = 'deleted'`,
    );
    await queryRunner.query(`DROP TYPE "quizzes_status_enum"`);
    await queryRunner.query(
      `CREATE TYPE "quizzes_status_enum" AS ENUM ('draft', 'published')`,
    );
    await queryRunner.query(`
      ALTER TABLE "quizzes"
      ALTER COLUMN "status" TYPE "quizzes_status_enum"
      USING "status"::"quizzes_status_enum"
    `);
    await queryRunner.query(
      `ALTER TABLE "quizzes" ALTER COLUMN "status" SET DEFAULT 'draft'`,
    );
  }
}
