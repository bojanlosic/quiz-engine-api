import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Quiz } from '../../quizzes/entities/quiz.entity';
import { User } from '../../users/entities/user.entity';
import { AttemptAnswer } from './attempt-answer.entity';

export enum AttemptStatus {
  IN_PROGRESS = 'in_progress',
  SUBMITTED = 'submitted',
  EXPIRED = 'expired',
}

@Entity('attempts')
@Index(['userId', 'createdAt'])
@Index('IDX_attempts_quiz_id', ['quizId'])
@Index('UQ_attempts_active_user_quiz', ['userId', 'quizId'], {
  unique: true,
  where: `"status" = 'in_progress'`,
})
@Check(
  'CHK_attempts_expiry_after_start',
  '"expiresAt" IS NULL OR "expiresAt" > "startedAt"',
)
export class Attempt extends BaseEntity {
  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, (user) => user.attempts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @Column({ type: 'uuid' })
  quizId!: string;

  @ManyToOne(() => Quiz, (quiz) => quiz.attempts, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'quizId' })
  quiz!: Quiz;

  @Column({
    type: 'enum',
    enum: AttemptStatus,
    default: AttemptStatus.IN_PROGRESS,
  })
  status!: AttemptStatus;

  @Column({ type: 'timestamptz' })
  startedAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt!: Date | null;

  @Column({ type: 'integer', nullable: true })
  score!: number | null;

  @Column({ type: 'integer' })
  totalQuestions!: number;

  @OneToMany(() => AttemptAnswer, (answer) => answer.attempt)
  answers!: AttemptAnswer[];
}
