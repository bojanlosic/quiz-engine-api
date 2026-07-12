import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttemptStatus } from '../entities/attempt.entity';

export class PaginationMeta {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;
}

export class QuizReference {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Node.js Fundamentals' })
  title!: string;
}

export class SafeQuestion {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Which runtime executes this API?' })
  questionText!: string;

  @ApiProperty({ type: [String], example: ['Node.js', 'Ruby'] })
  options!: string[];

  @ApiProperty({ example: 0 })
  position!: number;
}

export class AttemptAnswerResult {
  @ApiProperty({ format: 'uuid' })
  questionId!: string;

  @ApiProperty()
  questionText!: string;

  @ApiProperty({ type: [String] })
  options!: string[];

  @ApiProperty({ example: 0 })
  selectedOptionIndex!: number;

  @ApiProperty({ example: 0 })
  correctOptionIndex!: number;

  @ApiProperty({ example: true })
  isCorrect!: boolean;
}

export class AttemptResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: QuizReference })
  quiz!: QuizReference;

  @ApiProperty({ enum: AttemptStatus })
  status!: AttemptStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  startedAt!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  expiresAt!: Date | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  submittedAt!: Date | null;

  @ApiPropertyOptional({ example: 7, nullable: true })
  score!: number | null;

  @ApiProperty({ example: 10 })
  totalQuestions!: number;

  @ApiPropertyOptional({ type: [SafeQuestion] })
  questions?: SafeQuestion[];

  @ApiPropertyOptional({ type: [AttemptAnswerResult] })
  answers?: AttemptAnswerResult[];
}

export class PublishedQuizSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ example: 300, nullable: true })
  timeLimitSeconds!: number | null;

  @ApiProperty({ example: 10 })
  questionCount!: number;
}

export class AttemptHistoryItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: QuizReference })
  quiz!: QuizReference;

  @ApiProperty({ enum: AttemptStatus })
  status!: AttemptStatus;

  @ApiPropertyOptional({ nullable: true })
  score!: number | null;

  @ApiProperty()
  totalQuestions!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  startedAt!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  expiresAt!: Date | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  submittedAt!: Date | null;
}

export class PublishedQuizListResponse {
  @ApiProperty({ type: [PublishedQuizSummary] })
  items!: PublishedQuizSummary[];

  @ApiProperty({ type: PaginationMeta })
  meta!: PaginationMeta;
}

export class AttemptHistoryListResponse {
  @ApiProperty({ type: [AttemptHistoryItem] })
  items!: AttemptHistoryItem[];

  @ApiProperty({ type: PaginationMeta })
  meta!: PaginationMeta;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}
