import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Question } from '../../quizzes/entities/question.entity';
import { Attempt } from './attempt.entity';

@Entity('attempt_answers')
@Index(['attemptId', 'questionId'], { unique: true })
export class AttemptAnswer extends BaseEntity {
  @Column({ type: 'uuid' })
  attemptId!: string;

  @ManyToOne(() => Attempt, (attempt) => attempt.answers, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'attemptId' })
  attempt!: Attempt;

  @Column({ type: 'uuid' })
  questionId!: string;

  @ManyToOne(() => Question, (question) => question.attemptAnswers, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'questionId' })
  question!: Question;

  @Column({ type: 'integer' })
  selectedOptionIndex!: number;

  @Column()
  isCorrect!: boolean;
}
