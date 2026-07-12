import {
  DataSource,
  DeepPartial,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Question } from './entities/question.entity';
import { Quiz, QuizStatus } from './entities/quiz.entity';
import { QuizzesService } from './quizzes.service';

describe('QuizzesService', () => {
  let quizRepository: {
    create: jest.MockedFunction<(input: DeepPartial<Quiz>) => Quiz>;
    save: jest.MockedFunction<(quiz: Quiz) => Promise<Quiz>>;
    createQueryBuilder: jest.MockedFunction<
      (alias: string) => SelectQueryBuilder<Quiz>
    >;
  };
  let queryBuilder: {
    orderBy: jest.Mock;
    addOrderBy: jest.Mock;
    skip: jest.Mock;
    take: jest.Mock;
    where: jest.Mock;
    getManyAndCount: jest.MockedFunction<() => Promise<[Quiz[], number]>>;
  };
  let service: QuizzesService;

  beforeEach(() => {
    queryBuilder = {
      orderBy: jest.fn(),
      addOrderBy: jest.fn(),
      skip: jest.fn(),
      take: jest.fn(),
      where: jest.fn(),
      getManyAndCount: jest.fn(),
    };
    queryBuilder.orderBy.mockReturnValue(queryBuilder);
    queryBuilder.addOrderBy.mockReturnValue(queryBuilder);
    queryBuilder.skip.mockReturnValue(queryBuilder);
    queryBuilder.take.mockReturnValue(queryBuilder);
    queryBuilder.where.mockReturnValue(queryBuilder);

    quizRepository = {
      create: jest.fn((input) => input as Quiz),
      save: jest.fn((quiz) => Promise.resolve(quiz)),
      createQueryBuilder: jest.fn((alias: string) => {
        void alias;
        return queryBuilder as unknown as SelectQueryBuilder<Quiz>;
      }),
    };
    service = new QuizzesService(
      quizRepository as unknown as Repository<Quiz>,
      {} as Repository<Question>,
      {} as DataSource,
    );
  });

  it('creates quizzes as drafts with nullable defaults', async () => {
    const quiz = await service.createQuiz({ title: 'Architecture' });

    expect(quizRepository.create).toHaveBeenCalledWith({
      title: 'Architecture',
      description: null,
      timeLimitSeconds: null,
      status: QuizStatus.DRAFT,
    });
    expect(quiz.status).toBe(QuizStatus.DRAFT);
  });

  it('paginates quizzes and excludes deleted records by default', async () => {
    queryBuilder.getManyAndCount.mockResolvedValue([[], 41]);

    const result = await service.listQuizzes({ page: 2, limit: 20 });

    expect(queryBuilder.skip).toHaveBeenCalledWith(20);
    expect(queryBuilder.take).toHaveBeenCalledWith(20);
    expect(queryBuilder.where).toHaveBeenCalledWith('quiz.status != :deleted', {
      deleted: QuizStatus.DELETED,
    });
    expect(result.meta).toEqual({
      page: 2,
      limit: 20,
      total: 41,
      totalPages: 3,
    });
  });

  it('uses an explicit status filter when supplied', async () => {
    queryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

    await service.listQuizzes({
      page: 1,
      limit: 20,
      status: QuizStatus.DELETED,
    });

    expect(queryBuilder.where).toHaveBeenCalledWith('quiz.status = :status', {
      status: QuizStatus.DELETED,
    });
  });
});
