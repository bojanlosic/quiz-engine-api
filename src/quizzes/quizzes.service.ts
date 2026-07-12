import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Attempt } from '../attempts/entities/attempt.entity';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { ListQuizzesQueryDto } from './dto/list-quizzes-query.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { Question } from './entities/question.entity';
import { Quiz, QuizStatus } from './entities/quiz.entity';
import { PaginatedQuizzes } from './interfaces/paginated-quizzes.interface';

@Injectable()
export class QuizzesService {
  constructor(
    @InjectRepository(Quiz)
    private readonly quizzesRepository: Repository<Quiz>,
    @InjectRepository(Question)
    private readonly questionsRepository: Repository<Question>,
    private readonly dataSource: DataSource,
  ) {}

  async createQuiz(dto: CreateQuizDto): Promise<Quiz> {
    const quiz = this.quizzesRepository.create({
      title: dto.title,
      description: dto.description ?? null,
      timeLimitSeconds: dto.timeLimitSeconds ?? null,
      status: QuizStatus.DRAFT,
    });

    return this.quizzesRepository.save(quiz);
  }

  async listQuizzes(query: ListQuizzesQueryDto): Promise<PaginatedQuizzes> {
    const { page, limit, status } = query;
    const builder = this.quizzesRepository
      .createQueryBuilder('quiz')
      .orderBy('quiz.createdAt', 'DESC')
      .addOrderBy('quiz.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (status) {
      builder.where('quiz.status = :status', { status });
    } else {
      builder.where('quiz.status != :deleted', {
        deleted: QuizStatus.DELETED,
      });
    }

    const [items, total] = await builder.getManyAndCount();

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

  async getQuiz(id: string): Promise<Quiz> {
    const quiz = await this.quizzesRepository.findOne({
      where: { id },
      relations: { questions: true },
      order: { questions: { position: 'ASC' } },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    return quiz;
  }

  async updateQuiz(id: string, dto: UpdateQuizDto): Promise<Quiz> {
    return this.dataSource.transaction(async (manager) => {
      const quiz = await this.findLockedQuiz(manager, id);
      await this.assertMutable(manager, quiz);

      if (dto.title !== undefined) quiz.title = dto.title;
      if (dto.description !== undefined) quiz.description = dto.description;
      if (dto.timeLimitSeconds !== undefined) {
        quiz.timeLimitSeconds = dto.timeLimitSeconds;
      }

      return manager.save(quiz);
    });
  }

  async deleteQuiz(id: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const quiz = await this.findLockedQuiz(manager, id);

      if (quiz.status !== QuizStatus.DELETED) {
        quiz.status = QuizStatus.DELETED;
        await manager.save(quiz);
      }
    });
  }

  async publishQuiz(id: string): Promise<Quiz> {
    return this.dataSource.transaction(async (manager) => {
      const quiz = await this.findLockedQuiz(manager, id);

      if (quiz.status === QuizStatus.DELETED) {
        throw new ConflictException('Deleted quizzes cannot be published');
      }
      if (quiz.status === QuizStatus.PUBLISHED) {
        return quiz;
      }

      await this.assertMutable(manager, quiz);
      const questionCount = await manager.getRepository(Question).countBy({
        quizId: quiz.id,
      });
      if (questionCount === 0) {
        throw new ConflictException(
          'A quiz must contain at least one question before publishing',
        );
      }

      quiz.status = QuizStatus.PUBLISHED;
      return manager.save(quiz);
    });
  }

  async createQuestion(
    quizId: string,
    dto: CreateQuestionDto,
  ): Promise<Question> {
    return this.dataSource.transaction(async (manager) => {
      const quiz = await this.findLockedQuiz(manager, quizId);
      await this.assertMutable(manager, quiz);
      this.validateQuestion(dto.options, dto.correctOptionIndex);

      const rawPosition = await manager
        .getRepository(Question)
        .createQueryBuilder('question')
        .select('MAX(question.position)', 'max')
        .where('question.quizId = :quizId', { quizId })
        .getRawOne<{ max: string | null }>();
      const position = Number(rawPosition?.max ?? -1) + 1;
      const question = manager.create(Question, {
        quizId,
        questionText: dto.questionText,
        options: dto.options,
        correctOptionIndex: dto.correctOptionIndex,
        position,
      });

      return manager.save(question);
    });
  }

  async updateQuestion(
    quizId: string,
    questionId: string,
    dto: UpdateQuestionDto,
  ): Promise<Question> {
    return this.dataSource.transaction(async (manager) => {
      const quiz = await this.findLockedQuiz(manager, quizId);
      const question = await this.findQuestion(manager, quizId, questionId);
      await this.assertMutable(manager, quiz);

      const options = dto.options ?? question.options;
      const correctOptionIndex =
        dto.correctOptionIndex ?? question.correctOptionIndex;
      this.validateQuestion(options, correctOptionIndex);

      if (dto.questionText !== undefined) {
        question.questionText = dto.questionText;
      }
      if (dto.options !== undefined) question.options = dto.options;
      if (dto.correctOptionIndex !== undefined) {
        question.correctOptionIndex = dto.correctOptionIndex;
      }

      return manager.save(question);
    });
  }

  async deleteQuestion(quizId: string, questionId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const quiz = await this.findLockedQuiz(manager, quizId);
      const question = await this.findQuestion(manager, quizId, questionId);
      await this.assertMutable(manager, quiz);

      if (quiz.status === QuizStatus.PUBLISHED) {
        const questionCount = await manager.getRepository(Question).countBy({
          quizId,
        });
        if (questionCount <= 1) {
          throw new ConflictException(
            'A published quiz must retain at least one question',
          );
        }
      }

      await manager.remove(question);
    });
  }

  private async findLockedQuiz(
    manager: EntityManager,
    id: string,
  ): Promise<Quiz> {
    const quiz = await manager
      .getRepository(Quiz)
      .createQueryBuilder('quiz')
      .where('quiz.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    return quiz;
  }

  private async findQuestion(
    manager: EntityManager,
    quizId: string,
    questionId: string,
  ): Promise<Question> {
    const question = await manager.getRepository(Question).findOneBy({
      id: questionId,
      quizId,
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    return question;
  }

  private async assertMutable(
    manager: EntityManager,
    quiz: Quiz,
  ): Promise<void> {
    if (quiz.status === QuizStatus.DELETED) {
      throw new ConflictException('Deleted quizzes cannot be modified');
    }

    const attemptExists = await manager.getRepository(Attempt).existsBy({
      quizId: quiz.id,
    });
    if (attemptExists) {
      throw new ConflictException(
        'Quiz content cannot be modified after an attempt has started',
      );
    }
  }

  private validateQuestion(
    options: string[],
    correctOptionIndex: number,
  ): void {
    if (correctOptionIndex >= options.length) {
      throw new BadRequestException(
        'correctOptionIndex must reference an existing option',
      );
    }

    const normalizedOptions = options.map((option) =>
      option.trim().toLowerCase(),
    );
    if (new Set(normalizedOptions).size !== normalizedOptions.length) {
      throw new BadRequestException('Question options must be unique');
    }
  }
}
