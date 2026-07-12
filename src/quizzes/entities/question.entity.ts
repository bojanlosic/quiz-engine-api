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
import { AttemptAnswer } from '../../attempts/entities/attempt-answer.entity';
import { Quiz } from './quiz.entity';

@Entity('questions')
@Index(['quizId', 'position'], { unique: true })
@Check(
  'CHK_questions_correct_option_in_range',
  '"correctOptionIndex" < jsonb_array_length("options")',
)
export class Question extends BaseEntity {
  @Column({ type: 'uuid' })
  quizId!: string;

  @ManyToOne(() => Quiz, (quiz) => quiz.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quizId' })
  quiz!: Quiz;

  @Column({ type: 'text' })
  questionText!: string;

  @Column({ type: 'jsonb' })
  options!: string[];

  @Column({ type: 'integer' })
  correctOptionIndex!: number;

  @Column({ type: 'integer' })
  position!: number;

  @OneToMany(() => AttemptAnswer, (answer) => answer.question)
  attemptAnswers!: AttemptAnswer[];
}
