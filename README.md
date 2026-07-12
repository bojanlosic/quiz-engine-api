# Quiz Engine API

A NestJS, TypeScript, TypeORM, and PostgreSQL API for administering quizzes and tracking user attempts.

## Features

- User registration and JWT login with `admin` and `user` roles
- Admin quiz and multiple-choice question management
- Draft, published, and soft-deleted quiz lifecycle
- Timed and untimed attempts, retakes, transactional scoring, and history
- Docker workflows, database migrations, Swagger, validation, and RFC Problem Details errors

## Prerequisites

- Node.js 22+
- npm
- Docker with Docker Compose

## Quick Start: Local API

Run NestJS locally with PostgreSQL in Docker:

```bash
npm install
cp .env.example .env
docker compose up --detach db
npm run build
npm run seed:admin
npm run start:dev
```

Before seeding, replace the placeholder `JWT_SECRET` and `ADMIN_PASSWORD` in `.env`. The seed command is idempotent and creates or updates the configured admin account.

The API is available at `http://localhost:3000/api`.

In development, use:

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/docs-json`
- Health endpoint: `http://localhost:3000/api/health`

Swagger is intentionally disabled when `NODE_ENV=production`.

## Quick Start: Full Docker Stack

```bash
cp .env.example .env
docker compose up --build --detach

docker compose run --rm \
  -e ADMIN_EMAIL=admin@example.com \
  -e ADMIN_PASSWORD=change-me-now \
  api npm run seed:admin
```

Check and stop the stack:

```bash
curl http://localhost:3000/api/health
docker compose logs --follow api
docker compose down
```

PostgreSQL data persists in a named volume. Use `docker compose down --volumes` only when you intentionally want to erase local data.

## Happy-Path Usage

1. Log in with the seeded admin through `POST /api/auth/login`.
2. Send the returned token as `Authorization: Bearer <accessToken>`.
3. Create a draft quiz with `POST /api/admin/quizzes`.
4. Add questions through `POST /api/admin/quizzes/:quizId/questions`.
5. Publish it through `POST /api/admin/quizzes/:quizId/publish`.
6. Register a regular account through `POST /api/auth/register`.
7. With the user token, list `GET /api/quizzes` and start `POST /api/quizzes/:quizId/attempts`.
8. Submit every answer through `POST /api/attempts/:attemptId/submission`.
9. View results and retakes through `GET /api/me/attempts`.

Swagger provides request schemas, examples, response models, authorization controls, and error documentation for this flow.

## Migrations and Tests

Pending migrations run automatically during application startup.

```bash
npm run migration:run
npm run migration:revert

npm run lint:check
npm run typecheck
npm test -- --runInBand --watchman=false
npm run test:e2e -- --runInBand --watchman=false
npm run test:cov -- --runInBand --watchman=false
npm run build
```

Pull requests and pushes run the same lint, strict type-check, unit, PostgreSQL
end-to-end, and build checks in GitHub Actions.

End-to-end tests require PostgreSQL, which can be started with `docker compose up --detach db`.

## Documentation

- [Original challenge](docs/CHALLENGE.md)
- [Architecture and technical decisions](docs/ARCHITECTURE.md)
- [Implementation plan and delivery history](docs/IMPLEMENTATION_PLAN.md)
- [Potential improvements by domain](docs/IMPROVEMENTS.md)
