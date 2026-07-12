import { AttemptStatus } from '../entities/attempt.entity';

export interface SafeQuestion {
  id: string;
  questionText: string;
  options: string[];
  position: number;
}

export interface AttemptAnswerResult {
  questionId: string;
  questionText: string;
  options: string[];
  selectedOptionIndex: number;
  correctOptionIndex: number;
  isCorrect: boolean;
}

export interface AttemptResponse {
  id: string;
  quiz: { id: string; title: string };
  status: AttemptStatus;
  startedAt: Date;
  expiresAt: Date | null;
  submittedAt: Date | null;
  score: number | null;
  totalQuestions: number;
  questions?: SafeQuestion[];
  answers?: AttemptAnswerResult[];
}

export interface PublishedQuizSummary {
  id: string;
  title: string;
  description: string | null;
  timeLimitSeconds: number | null;
  questionCount: number;
}

export interface AttemptHistoryItem {
  id: string;
  quiz: { id: string; title: string };
  status: AttemptStatus;
  score: number | null;
  totalQuestions: number;
  startedAt: Date;
  expiresAt: Date | null;
  submittedAt: Date | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
