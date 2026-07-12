import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationMeta } from '../../attempts/interfaces/attempt-responses.interface';
import { QuizStatus } from '../entities/quiz.entity';

export class AdminQuestionResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  quizId!: string;

  @ApiProperty()
  questionText!: string;

  @ApiProperty({ type: [String] })
  options!: string[];

  @ApiProperty()
  correctOptionIndex!: number;

  @ApiProperty()
  position!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

export class AdminQuizResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ enum: QuizStatus })
  status!: QuizStatus;

  @ApiPropertyOptional({ nullable: true })
  timeLimitSeconds!: number | null;

  @ApiPropertyOptional({ type: [AdminQuestionResponse] })
  questions?: AdminQuestionResponse[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

export class AdminQuizListResponse {
  @ApiProperty({ type: [AdminQuizResponse] })
  items!: AdminQuizResponse[];

  @ApiProperty({ type: PaginationMeta })
  meta!: PaginationMeta;
}
