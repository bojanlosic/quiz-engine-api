import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Attempt } from '../../attempts/entities/attempt.entity';
import { Question } from './question.entity';

export enum QuizStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
}

@Entity('quizzes')
export class Quiz extends BaseEntity {
  @Column({ length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'enum', enum: QuizStatus, default: QuizStatus.DRAFT })
  status: QuizStatus;

  @Column({ type: 'integer', nullable: true })
  timeLimitSeconds: number | null;

  @OneToMany(() => Question, (question) => question.quiz)
  questions: Question[];

  @OneToMany(() => Attempt, (attempt) => attempt.quiz)
  attempts: Attempt[];
}
