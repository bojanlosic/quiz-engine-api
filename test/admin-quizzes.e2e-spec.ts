import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, Like } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-application';
import {
  Attempt,
  AttemptStatus,
} from '../src/attempts/entities/attempt.entity';
import { Question } from '../src/quizzes/entities/question.entity';
import { Quiz, QuizStatus } from '../src/quizzes/entities/quiz.entity';
import { User, UserRole } from '../src/users/entities/user.entity';

jest.setTimeout(30_000);

interface QuizListResponse {
  items: Quiz[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

describe('Admin quiz management (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let admin: User;
  let user: User;
  let adminToken: string;
  let userToken: string;
  const prefix = `quiz-e2e-${Date.now()}`;

  beforeAll(async () => {
    process.env.JWT_SECRET =
      process.env.JWT_SECRET ?? 'e2e-only-secret-with-at-least-32-characters';
    process.env.JWT_EXPIRES_IN = '15m';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApplication(app);
    await app.init();
    dataSource = app.get(DataSource);
    jwtService = app.get(JwtService);

    const passwordHash = await argon2.hash('e2e-password');
    admin = await dataSource.getRepository(User).save({
      email: `${prefix}-admin@example.com`,
      passwordHash,
      role: UserRole.ADMIN,
    });
    user = await dataSource.getRepository(User).save({
      email: `${prefix}-user@example.com`,
      passwordHash,
      role: UserRole.USER,
    });
    adminToken = await jwtService.signAsync({
      sub: admin.id,
      email: admin.email,
      role: admin.role,
    });
    userToken = await jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  });

  it('enforces authentication and the admin role', async () => {
    await request(app.getHttpServer()).get('/api/admin/quizzes').expect(401);
    const forbiddenResponse = await request(app.getHttpServer())
      .get('/api/admin/quizzes')
      .set('Authorization', `Bearer ${userToken}`)
      .expect('Content-Type', /application\/problem\+json/)
      .expect(403);
    expect(forbiddenResponse.body).toMatchObject({
      title: 'Forbidden',
      status: 403,
    });
  });

  it('supports the complete lifecycle and preserves soft-deleted data', async () => {
    const createdResponse = await request(app.getHttpServer())
      .post('/api/admin/quizzes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: `${prefix} Main quiz`,
        description: 'Lifecycle test',
        timeLimitSeconds: 60,
      })
      .expect(201);
    const quiz = createdResponse.body as Quiz;
    expect(quiz.status).toBe(QuizStatus.DRAFT);

    await request(app.getHttpServer())
      .post(`/api/admin/quizzes/${quiz.id}/publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
    await request(app.getHttpServer())
      .post(`/api/admin/quizzes/${quiz.id}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'Duplicate options',
        options: ['Same', ' same '],
        correctOptionIndex: 0,
      })
      .expect(400);

    const firstQuestionResponse = await request(app.getHttpServer())
      .post(`/api/admin/quizzes/${quiz.id}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'Which runtime executes this API?',
        options: ['Node.js', 'Ruby'],
        correctOptionIndex: 0,
      })
      .expect(201);
    const firstQuestion = firstQuestionResponse.body as Question;
    const secondQuestionResponse = await request(app.getHttpServer())
      .post(`/api/admin/quizzes/${quiz.id}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'Which language is used?',
        options: ['TypeScript', 'Java'],
        correctOptionIndex: 0,
      })
      .expect(201);
    const secondQuestion = secondQuestionResponse.body as Question;
    expect([firstQuestion.position, secondQuestion.position]).toEqual([0, 1]);

    await request(app.getHttpServer())
      .post(`/api/admin/quizzes/${quiz.id}/publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect((response) => {
        expect((response.body as Quiz).status).toBe(QuizStatus.PUBLISHED);
      });
    await request(app.getHttpServer())
      .patch(`/api/admin/quizzes/${quiz.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: `${prefix} Updated quiz` })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/admin/quizzes/${quiz.id}/questions/${secondQuestion.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/admin/quizzes/${quiz.id}/questions/${firstQuestion.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    const otherQuizResponse = await request(app.getHttpServer())
      .post('/api/admin/quizzes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: `${prefix} Other quiz` })
      .expect(201);
    const otherQuiz = otherQuizResponse.body as Quiz;
    await request(app.getHttpServer())
      .patch(`/api/admin/quizzes/${otherQuiz.id}/questions/${firstQuestion.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ questionText: 'Wrong parent' })
      .expect(404);

    const publishedListResponse = await request(app.getHttpServer())
      .get('/api/admin/quizzes?page=1&limit=1&status=published')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const publishedList = publishedListResponse.body as QuizListResponse;
    expect(publishedList.meta).toMatchObject({ page: 1, limit: 1 });
    expect(publishedList.items.some((item) => item.id === quiz.id)).toBe(true);

    await dataSource.getRepository(Attempt).save({
      userId: user.id,
      quizId: quiz.id,
      status: AttemptStatus.IN_PROGRESS,
      startedAt: new Date(),
      score: null,
      submittedAt: null,
      totalQuestions: 1,
    });
    await request(app.getHttpServer())
      .patch(`/api/admin/quizzes/${quiz.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Frozen' })
      .expect(409);
    await request(app.getHttpServer())
      .patch(`/api/admin/quizzes/${quiz.id}/questions/${firstQuestion.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ questionText: 'Frozen' })
      .expect(409);
    await request(app.getHttpServer())
      .post(`/api/admin/quizzes/${quiz.id}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'Frozen',
        options: ['A', 'B'],
        correctOptionIndex: 0,
      })
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/api/admin/quizzes/${quiz.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/admin/quizzes/${quiz.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);
    const detailResponse = await request(app.getHttpServer())
      .get(`/api/admin/quizzes/${quiz.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const deletedDetail = detailResponse.body as Quiz;
    expect(deletedDetail.status).toBe(QuizStatus.DELETED);
    expect(deletedDetail.questions).toHaveLength(1);

    const defaultListResponse = await request(app.getHttpServer())
      .get('/api/admin/quizzes')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const defaultList = defaultListResponse.body as QuizListResponse;
    expect(defaultList.items.some((item) => item.id === quiz.id)).toBe(false);
    const deletedListResponse = await request(app.getHttpServer())
      .get('/api/admin/quizzes?status=deleted')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const deletedList = deletedListResponse.body as QuizListResponse;
    expect(deletedList.items.some((item) => item.id === quiz.id)).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/admin/quizzes/${quiz.id}/publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
    await request(app.getHttpServer())
      .patch(`/api/admin/quizzes/${quiz.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Deleted' })
      .expect(409);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.getRepository(Attempt).delete({ userId: user.id });
      await dataSource
        .getRepository(Quiz)
        .delete({ title: Like(`${prefix}%`) });
      await dataSource.getRepository(User).delete([admin.id, user.id]);
    }
    await app?.close();
  });
});
