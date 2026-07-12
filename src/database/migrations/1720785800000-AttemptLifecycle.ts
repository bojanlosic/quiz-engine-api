import { MigrationInterface, QueryRunner } from 'typeorm';

export class AttemptLifecycle1720785800000 implements MigrationInterface {
  name = 'AttemptLifecycle1720785800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "attempts" ADD COLUMN "expiresAt" timestamptz`,
    );
    await queryRunner.query(`
      ALTER TABLE "attempts"
      ADD CONSTRAINT "CHK_attempts_expiry_after_start"
      CHECK ("expiresAt" IS NULL OR "expiresAt" > "startedAt")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_attempts_active_user_quiz"
      ON "attempts" ("userId", "quizId")
      WHERE "status" = 'in_progress'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_attempts_active_user_quiz"`);
    await queryRunner.query(`
      ALTER TABLE "attempts"
      DROP CONSTRAINT "CHK_attempts_expiry_after_start"
    `);
    await queryRunner.query(`ALTER TABLE "attempts" DROP COLUMN "expiresAt"`);
  }
}
