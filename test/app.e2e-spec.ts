import { Controller, Get } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../src/auth/decorators/current-user.decorator';
import { AuthResponse } from '../src/auth/interfaces/auth-response.interface';
import type { AuthenticatedUser } from '../src/auth/interfaces/authenticated-user.interface';
import { User, UserRole } from '../src/users/entities/user.entity';
import { ProblemDetails } from '../src/common/http/problem-details.model';
import { AppModule } from './../src/app.module';
import { configureApplication } from '../src/configure-application';

jest.setTimeout(30_000);

@Controller('_test')
class ProtectedTestController {
  @Get('me')
  getCurrentUser(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwtService: JwtService;
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'secure-password-123';

  beforeAll(async () => {
    process.env.JWT_SECRET =
      process.env.JWT_SECRET ?? 'e2e-only-secret-with-at-least-32-characters';
    process.env.JWT_EXPIRES_IN = '15m';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProtectedTestController],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApplication(app);
    await app.init();
    dataSource = app.get(DataSource);
    jwtService = app.get(JwtService);
  });

  it('keeps the health endpoint public', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('returns Problem Details when authentication is missing', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/_test/me')
      .expect('Content-Type', /application\/problem\+json/)
      .expect(401);

    expect(response.body).toMatchObject({
      type: 'about:blank',
      title: 'Unauthorized',
      status: 401,
      instance: '/api/_test/me',
    });
  });

  it('returns validation errors as Problem Details', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'invalid', password: 'short' })
      .expect('Content-Type', /application\/problem\+json/)
      .expect(400);

    const problem = response.body as ProblemDetails;
    expect(problem).toMatchObject({
      type: 'urn:quiz-engine:problem:validation-error',
      status: 400,
      detail: 'Request validation failed',
    });
    expect(Array.isArray(problem.errors)).toBe(true);
  });

  it('standardizes unknown route errors', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/does-not-exist')
      .expect('Content-Type', /application\/problem\+json/)
      .expect(404);

    expect(response.body).toMatchObject({
      type: 'about:blank',
      status: 404,
      instance: '/api/does-not-exist',
    });
  });

  it('registers a normalized user and returns a token', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: `  ${email.toUpperCase()} `, password })
      .expect(201);
    const responseBody = response.body as AuthResponse;

    expect(typeof responseBody.accessToken).toBe('string');
    expect(responseBody.user).toMatchObject({
      email,
      role: UserRole.USER,
    });
    expect(responseBody.user).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate registration', () => {
    return request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password })
      .expect(409);
  });

  it('logs in and exposes the authenticated identity to CurrentUser', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    const loginBody = loginResponse.body as AuthResponse;

    const identityResponse = await request(app.getHttpServer())
      .get('/api/_test/me')
      .set('Authorization', `Bearer ${loginBody.accessToken}`)
      .expect(200);
    const identityBody = identityResponse.body as AuthenticatedUser;

    expect(identityBody).toEqual({
      userId: loginBody.user.id,
      email,
      role: UserRole.USER,
    });
  });

  it('rejects invalid credentials and malformed tokens', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'incorrect-password' })
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/_test/me')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);
  });

  it('rejects expired tokens', async () => {
    const user = await dataSource
      .getRepository(User)
      .findOneByOrFail({ email });
    const expiredToken = await jwtService.signAsync(
      { sub: user.id, email: user.email, role: user.role },
      { expiresIn: -1 },
    );

    return request(app.getHttpServer())
      .get('/api/_test/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.getRepository(User).delete({ email });
    }
    await app?.close();
  });
});
