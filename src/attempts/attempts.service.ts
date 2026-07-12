import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { Question } from '../quizzes/entities/question.entity';
import { Quiz, QuizStatus } from '../quizzes/entities/quiz.entity';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { AttemptAnswer } from './entities/attempt-answer.entity';
import { Attempt, AttemptStatus } from './entities/attempt.entity';
import {
  AttemptAnswerResult,
  AttemptHistoryItem,
  AttemptResponse,
  PaginatedResponse,
  PublishedQuizSummary,
  SafeQuestion,
} from './interfaces/attempt-responses.interface';

interface PostgresDriverError {
  code?: string;
  constraint?: string;
}

@Injectable()
export class AttemptsService {
  constructor(
    @InjectRepository(Attempt)
    private readonly attemptsRepository: Repository<Attempt>,
    @InjectRepository(Quiz)
    private readonly quizzesRepository: Repository<Quiz>,
    private readonly dataSource: DataSource,
  ) {}

  async listPublishedQuizzes(
    query: PaginationQueryDto,
  ): Promise<PaginatedResponse<PublishedQuizSummary>> {
    const { page, limit } = query;
    const builder = this.quizzesRepository
      .createQueryBuilder('quiz')
      .where('quiz.status = :status', { status: QuizStatus.PUBLISHED })
      .orderBy('quiz.createdAt', 'DESC')
      .addOrderBy('quiz.id', 'DESC');
    const total = await builder.getCount();
    const { entities: quizzes, raw } = await builder
      .addSelect(
        (subQuery) =>
          subQuery
            .select('COUNT(*)')
            .from(Question, 'question')
            .where('question.quizId = quiz.id'),
        'questionCount',
      )
      .skip((page - 1) * limit)
      .take(limit)
      .getRawAndEntities();

    return this.paginate(
      quizzes.map((quiz, index) => ({
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        timeLimitSeconds: quiz.timeLimitSeconds,
        questionCount: Number(
          (raw[index] as { questionCount: string }).questionCount,
        ),
      })),
      page,
      limit,
      total,
    );
  }

  async startAttempt(quizId: string, userId: string): Promise<AttemptResponse> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const quiz = await manager
          .getRepository(Quiz)
          .createQueryBuilder('quiz')
          .where('quiz.id = :quizId', { quizId })
          .andWhere('quiz.status = :status', {
            status: QuizStatus.PUBLISHED,
          })
          .setLock('pessimistic_read')
          .getOne();
        if (!quiz) {
          throw new NotFoundException('Quiz not found');
        }

        const activeAttempt = await manager
          .getRepository(Attempt)
          .createQueryBuilder('attempt')
          .where('attempt.userId = :userId', { userId })
          .andWhere('attempt.quizId = :quizId', { quizId })
          .andWhere('attempt.status = :status', {
            status: AttemptStatus.IN_PROGRESS,
          })
          .setLock('pessimistic_write')
          .getOne();
        const now = new Date();

        if (activeAttempt && !this.hasExpired(activeAttempt, now)) {
          throw new ConflictException(
            'An in-progress attempt already exists for this quiz',
          );
        }
        if (activeAttempt) {
          activeAttempt.status = AttemptStatus.EXPIRED;
          await manager.save(activeAttempt);
        }

        const questions = await manager.getRepository(Question).find({
          where: { quizId },
          order: { position: 'ASC' },
        });
        const expiresAt = quiz.timeLimitSeconds
          ? new Date(now.getTime() + quiz.timeLimitSeconds * 1000)
          : null;
        const attempt = manager.create(Attempt, {
          userId,
          quizId,
          quiz,
          status: AttemptStatus.IN_PROGRESS,
          startedAt: now,
          expiresAt,
          submittedAt: null,
          score: null,
          totalQuestions: questions.length,
        });
        const savedAttempt = await manager.save(attempt);

        return this.toAttemptResponse(savedAttempt, quiz, questions);
      });
    } catch (error) {
      if (this.isActiveAttemptUniqueViolation(error)) {
        throw new ConflictException(
          'An in-progress attempt already exists for this quiz',
        );
      }
      throw error;
    }
  }

  async getAttempt(id: string, userId: string): Promise<AttemptResponse> {
    return this.dataSource.transaction(async (manager) => {
      const attempt = await this.findLockedOwnedAttempt(manager, id, userId);
      const now = new Date();

      if (
        attempt.status === AttemptStatus.IN_PROGRESS &&
        this.hasExpired(attempt, now)
      ) {
        attempt.status = AttemptStatus.EXPIRED;
        await manager.save(attempt);
      }

      if (attempt.status === AttemptStatus.SUBMITTED) {
        const answers = await this.loadAnswerResults(manager, attempt.id);
        return this.toAttemptResponse(
          attempt,
          attempt.quiz,
          undefined,
          answers,
        );
      }
      if (attempt.status === AttemptStatus.IN_PROGRESS) {
        const questions = await this.loadQuestions(manager, attempt.quizId);
        return this.toAttemptResponse(attempt, attempt.quiz, questions);
      }

      return this.toAttemptResponse(attempt, attempt.quiz);
    });
  }

  async submitAttempt(
    id: string,
    userId: string,
    dto: SubmitAttemptDto,
  ): Promise<AttemptResponse> {
    const result = await this.dataSource.transaction(async (manager) => {
      const attempt = await this.findLockedOwnedAttempt(manager, id, userId);

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new ConflictException('Attempt is no longer in progress');
      }
      if (this.hasExpired(attempt, new Date())) {
        attempt.status = AttemptStatus.EXPIRED;
        await manager.save(attempt);
        return { expired: true as const };
      }

      const questions = await this.loadQuestions(manager, attempt.quizId);
      const answersByQuestion = this.validateSubmission(questions, dto);
      const submittedAt = new Date();
      let score = 0;
      const answers = questions.map((question) => {
        const selectedOptionIndex = answersByQuestion.get(question.id)!;
        const isCorrect = selectedOptionIndex === question.correctOptionIndex;
        if (isCorrect) score += 1;

        return manager.create(AttemptAnswer, {
          attemptId: attempt.id,
          questionId: question.id,
          selectedOptionIndex,
          isCorrect,
        });
      });

      await manager.save(answers);
      attempt.status = AttemptStatus.SUBMITTED;
      attempt.score = score;
      attempt.submittedAt = submittedAt;
      await manager.save(attempt);

      const answerResults = questions.map((question) => {
        const selectedOptionIndex = answersByQuestion.get(question.id)!;
        return this.toAnswerResult(
          question,
          selectedOptionIndex,
          selectedOptionIndex === question.correctOptionIndex,
        );
      });

      return {
        expired: false as const,
        response: this.toAttemptResponse(
          attempt,
          attempt.quiz,
          undefined,
          answerResults,
        ),
      };
    });

    if (result.expired) {
      throw new ConflictException('Attempt time limit has expired');
    }
    return result.response;
  }

  async listHistory(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<PaginatedResponse<AttemptHistoryItem>> {
    const now = new Date();
    await this.attemptsRepository
      .createQueryBuilder()
      .update(Attempt)
      .set({ status: AttemptStatus.EXPIRED })
      .where('"userId" = :userId', { userId })
      .andWhere('status = :status', { status: AttemptStatus.IN_PROGRESS })
      .andWhere('"expiresAt" IS NOT NULL')
      .andWhere('"expiresAt" <= :now', { now })
      .execute();

    const { page, limit } = query;
    const [attempts, total] = await this.attemptsRepository.findAndCount({
      where: { userId },
      relations: { quiz: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return this.paginate(
      attempts.map((attempt) => ({
        id: attempt.id,
        quiz: { id: attempt.quiz.id, title: attempt.quiz.title },
        status: attempt.status,
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        submittedAt: attempt.submittedAt,
      })),
      page,
      limit,
      total,
    );
  }

  private async findLockedOwnedAttempt(
    manager: EntityManager,
    id: string,
    userId: string,
  ): Promise<Attempt> {
    const attempt = await manager
      .getRepository(Attempt)
      .createQueryBuilder('attempt')
      .innerJoinAndSelect('attempt.quiz', 'quiz')
      .where('attempt.id = :id', { id })
      .andWhere('attempt.userId = :userId', { userId })
      .setLock('pessimistic_write')
      .getOne();

    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }
    return attempt;
  }

  private loadQuestions(
    manager: EntityManager,
    quizId: string,
  ): Promise<Question[]> {
    return manager.getRepository(Question).find({
      where: { quizId },
      order: { position: 'ASC' },
    });
  }

  private async loadAnswerResults(
    manager: EntityManager,
    attemptId: string,
  ): Promise<AttemptAnswerResult[]> {
    const answers = await manager.getRepository(AttemptAnswer).find({
      where: { attemptId },
      relations: { question: true },
      order: { question: { position: 'ASC' } },
    });
    return answers.map((answer) =>
      this.toAnswerResult(
        answer.question,
        answer.selectedOptionIndex,
        answer.isCorrect,
      ),
    );
  }

  private validateSubmission(
    questions: Question[],
    dto: SubmitAttemptDto,
  ): Map<string, number> {
    if (dto.answers.length !== questions.length) {
      throw new BadRequestException(
        'Exactly one answer is required for every question',
      );
    }

    const answers = new Map<string, number>();
    for (const answer of dto.answers) {
      if (answers.has(answer.questionId)) {
        throw new BadRequestException('Duplicate question answers are invalid');
      }
      answers.set(answer.questionId, answer.selectedOptionIndex);
    }

    for (const question of questions) {
      const selectedOptionIndex = answers.get(question.id);
      if (selectedOptionIndex === undefined) {
        throw new BadRequestException(
          'Submitted answers do not match this quiz',
        );
      }
      if (selectedOptionIndex >= question.options.length) {
        throw new BadRequestException(
          'Selected option index must reference an existing option',
        );
      }
    }

    return answers;
  }

  private hasExpired(attempt: Attempt, now: Date): boolean {
    return Boolean(attempt.expiresAt && now >= attempt.expiresAt);
  }

  private toAttemptResponse(
    attempt: Attempt,
    quiz: Quiz,
    questions?: Question[],
    answers?: AttemptAnswerResult[],
  ): AttemptResponse {
    return {
      id: attempt.id,
      quiz: { id: quiz.id, title: quiz.title },
      status: attempt.status,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      submittedAt: attempt.submittedAt,
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      ...(questions
        ? {
            questions: questions.map((question) =>
              this.toSafeQuestion(question),
            ),
          }
        : {}),
      ...(answers ? { answers } : {}),
    };
  }

  private toSafeQuestion(question: Question): SafeQuestion {
    return {
      id: question.id,
      questionText: question.questionText,
      options: question.options,
      position: question.position,
    };
  }

  private toAnswerResult(
    question: Question,
    selectedOptionIndex: number,
    isCorrect: boolean,
  ): AttemptAnswerResult {
    return {
      questionId: question.id,
      questionText: question.questionText,
      options: question.options,
      selectedOptionIndex,
      correctOptionIndex: question.correctOptionIndex,
      isCorrect,
    };
  }

  private paginate<T>(
    items: T[],
    page: number,
    limit: number,
    total: number,
  ): PaginatedResponse<T> {
    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  private isActiveAttemptUniqueViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    const driverError = error.driverError as PostgresDriverError;
    return (
      driverError.code === '23505' &&
      driverError.constraint === 'UQ_attempts_active_user_quiz'
    );
  }
}
