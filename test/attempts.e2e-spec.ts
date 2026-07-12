import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In, Like } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  AttemptResponse,
  PaginatedResponse,
  PublishedQuizSummary,
} from '../src/attempts/interfaces/attempt-responses.interface';
import {
  Attempt,
  AttemptStatus,
} from '../src/attempts/entities/attempt.entity';
import { Question } from '../src/quizzes/entities/question.entity';
import { Quiz, QuizStatus } from '../src/quizzes/entities/quiz.entity';
import { User, UserRole } from '../src/users/entities/user.entity';

jest.setTimeout(30_000);

describe('Quiz attempts (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let user: User;
  let otherUser: User;
  let admin: User;
  let userToken: string;
  let otherUserToken: string;
  let adminToken: string;
  let publishedQuiz: Quiz;
  let timedQuiz: Quiz;
  let draftQuiz: Quiz;
  let deletedQuiz: Quiz;
  let questions: Question[];
  const prefix = `attempt-e2e-${Date.now()}`;

  beforeAll(async () => {
    process.env.JWT_SECRET =
      process.env.JWT_SECRET ?? 'e2e-only-secret-with-at-least-32-characters';
    process.env.JWT_EXPIRES_IN = '15m';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true,
      }),
    );
    await app.init();
    dataSource = app.get(DataSource);
    jwtService = app.get(JwtService);

    const passwordHash = await argon2.hash('e2e-password');
    [user, otherUser, admin] = await dataSource.getRepository(User).save([
      {
        email: `${prefix}-user@example.com`,
        passwordHash,
        role: UserRole.USER,
      },
      {
        email: `${prefix}-other@example.com`,
        passwordHash,
        role: UserRole.USER,
      },
      {
        email: `${prefix}-admin@example.com`,
        passwordHash,
        role: UserRole.ADMIN,
      },
    ]);
    userToken = await signToken(user);
    otherUserToken = await signToken(otherUser);
    adminToken = await signToken(admin);

    [publishedQuiz, timedQuiz, draftQuiz, deletedQuiz] = await dataSource
      .getRepository(Quiz)
      .save([
        {
          title: `${prefix} Published`,
          description: 'Public quiz',
          status: QuizStatus.PUBLISHED,
          timeLimitSeconds: null,
        },
        {
          title: `${prefix} Timed`,
          description: null,
          status: QuizStatus.PUBLISHED,
          timeLimitSeconds: 60,
        },
        {
          title: `${prefix} Draft`,
          description: null,
          status: QuizStatus.DRAFT,
          timeLimitSeconds: null,
        },
        {
          title: `${prefix} Deleted`,
          description: null,
          status: QuizStatus.DELETED,
          timeLimitSeconds: null,
        },
      ]);
    questions = await dataSource.getRepository(Question).save([
      {
        quizId: publishedQuiz.id,
        questionText: 'Two plus two?',
        options: ['4', '5'],
        correctOptionIndex: 0,
        position: 0,
      },
      {
        quizId: publishedQuiz.id,
        questionText: 'Node.js language?',
        options: ['TypeScript', 'COBOL'],
        correctOptionIndex: 0,
        position: 1,
      },
      {
        quizId: timedQuiz.id,
        questionText: 'Timed?',
        options: ['Yes', 'No'],
        correctOptionIndex: 0,
        position: 0,
      },
    ]);
  });

  async function signToken(account: User): Promise<string> {
    return jwtService.signAsync({
      sub: account.id,
      email: account.email,
      role: account.role,
    });
  }

  it('restricts the user quiz API to authenticated user accounts', async () => {
    await request(app.getHttpServer()).get('/api/quizzes').expect(401);
    await request(app.getHttpServer())
      .get('/api/quizzes')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);
  });

  it('lists only published quizzes without answer data', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/quizzes?page=1&limit=20')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const body = response.body as PaginatedResponse<PublishedQuizSummary>;

    expect(body.items.some((quiz) => quiz.id === publishedQuiz.id)).toBe(true);
    expect(body.items.some((quiz) => quiz.id === draftQuiz.id)).toBe(false);
    expect(body.items.some((quiz) => quiz.id === deletedQuiz.id)).toBe(false);
    expect(
      body.items.find((quiz) => quiz.id === publishedQuiz.id),
    ).toMatchObject({ questionCount: 2 });
    expect(JSON.stringify(body)).not.toContain('correctOptionIndex');
  });

  it('hides non-published quizzes when starting', async () => {
    for (const quiz of [draftQuiz, deletedQuiz]) {
      await request(app.getHttpServer())
        .post(`/api/quizzes/${quiz.id}/attempts`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(404);
    }
  });

  it('starts, validates, scores, and returns an untimed attempt', async () => {
    const startResponse = await request(app.getHttpServer())
      .post(`/api/quizzes/${publishedQuiz.id}/attempts`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(201);
    const attempt = startResponse.body as AttemptResponse;
    expect(attempt.expiresAt).toBeNull();
    expect(attempt.questions).toHaveLength(2);
    expect(JSON.stringify(attempt.questions)).not.toContain(
      'correctOptionIndex',
    );

    await request(app.getHttpServer())
      .post(`/api/quizzes/${publishedQuiz.id}/attempts`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(409);
    await request(app.getHttpServer())
      .get(`/api/attempts/${attempt.id}`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/attempts/${attempt.id}/submission`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [{ questionId: questions[0].id, selectedOptionIndex: 0 }],
      })
      .expect(400);
    await request(app.getHttpServer())
      .post(`/api/attempts/${attempt.id}/submission`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [
          { questionId: questions[0].id, selectedOptionIndex: 8 },
          { questionId: questions[1].id, selectedOptionIndex: 0 },
        ],
      })
      .expect(400);

    const submissionResponse = await request(app.getHttpServer())
      .post(`/api/attempts/${attempt.id}/submission`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [
          { questionId: questions[0].id, selectedOptionIndex: 0 },
          { questionId: questions[1].id, selectedOptionIndex: 1 },
        ],
      })
      .expect(200);
    const result = submissionResponse.body as AttemptResponse;
    expect(result).toMatchObject({
      status: AttemptStatus.SUBMITTED,
      score: 1,
      totalQuestions: 2,
    });
    expect(result.answers).toHaveLength(2);
    expect(result.answers?.[0]).toHaveProperty('correctOptionIndex');

    await request(app.getHttpServer())
      .post(`/api/attempts/${attempt.id}/submission`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [
          { questionId: questions[0].id, selectedOptionIndex: 0 },
          { questionId: questions[1].id, selectedOptionIndex: 0 },
        ],
      })
      .expect(409);
  });

  it('allows completion after soft deletion and records history', async () => {
    const retakeResponse = await request(app.getHttpServer())
      .post(`/api/quizzes/${publishedQuiz.id}/attempts`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(201);
    const retake = retakeResponse.body as AttemptResponse;

    await request(app.getHttpServer())
      .delete(`/api/admin/quizzes/${publishedQuiz.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .post(`/api/attempts/${retake.id}/submission`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [
          { questionId: questions[0].id, selectedOptionIndex: 0 },
          { questionId: questions[1].id, selectedOptionIndex: 0 },
        ],
      })
      .expect(200);

    const historyResponse = await request(app.getHttpServer())
      .get('/api/me/attempts?page=1&limit=20')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const history = historyResponse.body as PaginatedResponse<{
      id: string;
      status: AttemptStatus;
    }>;
    expect(history.items.some((item) => item.id === retake.id)).toBe(true);
  });

  it('persists expiration, rejects late answers, and then permits a retake', async () => {
    const startResponse = await request(app.getHttpServer())
      .post(`/api/quizzes/${timedQuiz.id}/attempts`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(201);
    const attempt = startResponse.body as AttemptResponse;
    expect(attempt.expiresAt).not.toBeNull();

    const oldStart = new Date(Date.now() - 120_000);
    const oldExpiry = new Date(Date.now() - 60_000);
    await dataSource.getRepository(Attempt).update(attempt.id, {
      startedAt: oldStart,
      expiresAt: oldExpiry,
    });
    await request(app.getHttpServer())
      .post(`/api/attempts/${attempt.id}/submission`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [{ questionId: questions[2].id, selectedOptionIndex: 0 }],
      })
      .expect(409);
    const expired = await dataSource
      .getRepository(Attempt)
      .findOneByOrFail({ id: attempt.id });
    expect(expired.status).toBe(AttemptStatus.EXPIRED);
    expect(expired.score).toBeNull();

    await request(app.getHttpServer())
      .post(`/api/quizzes/${timedQuiz.id}/attempts`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(201);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource
        .getRepository(Attempt)
        .delete({ userId: In([user.id, otherUser.id]) });
      await dataSource
        .getRepository(Quiz)
        .delete({ title: Like(`${prefix}%`) });
      await dataSource
        .getRepository(User)
        .delete([user.id, otherUser.id, admin.id]);
    }
    await app?.close();
  });
});
