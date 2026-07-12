import { Quiz } from '../entities/quiz.entity';

export interface PaginatedQuizzes {
  items: Quiz[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
