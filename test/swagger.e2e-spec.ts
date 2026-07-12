import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-application';
import { configureSwagger } from '../src/configure-swagger';

jest.setTimeout(30_000);

describe('OpenAPI (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.JWT_SECRET =
      process.env.JWT_SECRET ?? 'e2e-only-secret-with-at-least-32-characters';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApplication(app);
  });

  it('does not configure documentation outside development', () => {
    expect(configureSwagger(app, 'production')).toBeNull();
  });

  it('documents all API groups and bearer authentication in development', async () => {
    const document = configureSwagger(app, 'development');
    await app.init();

    expect(document).not.toBeNull();
    expect(document?.paths).toHaveProperty('/api/health');
    expect(document?.paths).toHaveProperty('/api/auth/register');
    expect(document?.paths).toHaveProperty('/api/admin/quizzes');
    expect(document?.paths).toHaveProperty('/api/quizzes');
    expect(document?.paths).toHaveProperty('/api/attempts/{id}/submission');
    expect(document?.paths).toHaveProperty('/api/me/attempts');
    expect(document?.components?.securitySchemes).toHaveProperty('bearer');
    expect(document?.components?.schemas).toHaveProperty('AuthCredentialsDto');
    expect(document?.components?.schemas).toHaveProperty('AttemptResponse');
    expect(document?.components?.schemas).toHaveProperty('ProblemDetails');
    expect(document?.paths['/api/quizzes']?.get?.security).toContainEqual({
      bearer: [],
    });

    await request(app.getHttpServer()).get('/docs-json').expect(200);
  });

  afterAll(async () => {
    await app?.close();
  });
});
