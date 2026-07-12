# Quiz Engine API

A NestJS and PostgreSQL backend for creating quizzes, taking them, and tracking results. The project is being developed as a take-home exercise; the original requirements are preserved in [docs/CHALLENGE.md](docs/CHALLENGE.md), and technical decisions are recorded in [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Current Status

The core quiz engine workflow is complete:

- NestJS 11 and TypeScript
- PostgreSQL 17 and TypeORM
- Explicit database migrations (`synchronize` is disabled)
- Initial entities for users, quizzes, questions, attempts, and answers
- Validated environment configuration
- Local and full-Docker workflows
- Health endpoint at `GET /api/health`
- Argon2id password hashing and JWT authentication
- Global authentication with reusable public-route and role guards
- Explicit, idempotent admin seeding
- Admin quiz and question management with publishing and soft deletion
- Transactional lifecycle protection after quiz attempts begin
- Safe user quiz listing and timed or untimed attempts
- Transactional scoring, retakes, expiry, and result history

Swagger, standardized errors, and final submission polish remain.

## Prerequisites

- Node.js 22+
- npm
- Docker with Docker Compose

## Run Locally with PostgreSQL in Docker

Install dependencies and create your environment file:

```bash
npm install
cp .env.example .env
```

Start only PostgreSQL:

```bash
docker compose up --detach db
```

Start NestJS on the host:

```bash
npm run start:dev
```

The application is available at `http://localhost:3000/api`. Pending migrations run automatically during startup.

For development, `.env.example` includes visible placeholder admin credentials. Change them in `.env` before running the admin seed below. The `.env` file is ignored by Git and must never be committed.

## Create the Initial Admin

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, build the application, and run the explicit seed command:

```bash
npm run build
npm run seed:admin
```

The command is idempotent: rerunning it updates the matching account's password and ensures it has the `admin` role. It is never run automatically during application startup.

For the Dockerized application, pass the seed-only variables explicitly:

```bash
docker compose run --rm \
  -e ADMIN_EMAIL=admin@example.com \
  -e ADMIN_PASSWORD=change-me-now \
  api npm run seed:admin
```

## Run the Complete Stack in Docker

Build and start the API and PostgreSQL:

```bash
docker compose up --build --detach
```

Check the service:

```bash
curl http://localhost:3000/api/health
```

View logs or stop the stack:

```bash
docker compose logs --follow api
docker compose down
```

Database data is kept in a named Docker volume. To remove it intentionally, run `docker compose down --volumes`.

## Authentication

Register a user:

```bash
curl --request POST http://localhost:3000/api/auth/register \
  --header 'Content-Type: application/json' \
  --data '{"email":"user@example.com","password":"secure-password-123"}'
```

Log in:

```bash
curl --request POST http://localhost:3000/api/auth/login \
  --header 'Content-Type: application/json' \
  --data '{"email":"user@example.com","password":"secure-password-123"}'
```

Both endpoints return an access token and a safe user summary. Send the token to protected endpoints as `Authorization: Bearer <accessToken>`. Public registration always creates the `user` role.

## Security and Trade-offs

- **Authentication and users are separate modules.** Authentication owns credentials, password verification, tokens, and guards. Users owns persistence and account data. This keeps domain modules from depending on authentication internals without introducing unnecessary separate services.
- **Passwords use Argon2id.** Passwords must contain 8–128 characters. The API permits passphrases and intentionally avoids composition rules such as requiring symbols or uppercase letters, which often encourage predictable passwords. A production system could add breached-password checks and tune Argon2 parameters based on deployment resources.
- **JWTs are short-lived bearer tokens.** Access tokens expire after 15 minutes by default. Refresh tokens, revocation, and session management are intentionally outside the take-home scope.
- **Tokens are returned in JSON intentionally.** This keeps the backend API client-agnostic. A browser-specific application could instead use `Secure`, `HttpOnly`, `SameSite` cookies to reduce token exposure to JavaScript, with an appropriate CSRF strategy.
- **Public registration cannot create admins.** Admin creation is an explicit, idempotent operational command and never occurs implicitly during application startup.
- **Authentication errors do not reveal account existence.** Login uses the same unauthorized response for an unknown email and an incorrect password. Password hashes are excluded from normal database selections and API responses.
- **Success responses follow the resource shape.** The API avoids a redundant `{ success, data }` envelope. Error responses will receive one stable, documented Problem Details-style format during the final API-polish phase.

These decisions optimize for secure defaults, a small review surface, and clear evolution paths rather than implementing every production identity feature in a take-home project.

## Admin Quiz Management

Admin endpoints require a bearer token whose user has the `admin` role.

```text
POST   /api/admin/quizzes
GET    /api/admin/quizzes?page=1&limit=20&status=published
GET    /api/admin/quizzes/:id
PATCH  /api/admin/quizzes/:id
DELETE /api/admin/quizzes/:id
POST   /api/admin/quizzes/:id/publish
POST   /api/admin/quizzes/:quizId/questions
PATCH  /api/admin/quizzes/:quizId/questions/:questionId
DELETE /api/admin/quizzes/:quizId/questions/:questionId
```

Create a draft quiz and add a question:

```bash
curl --request POST http://localhost:3000/api/admin/quizzes \
  --header 'Authorization: Bearer <accessToken>' \
  --header 'Content-Type: application/json' \
  --data '{"title":"Node.js Fundamentals","timeLimitSeconds":300}'

curl --request POST http://localhost:3000/api/admin/quizzes/<quizId>/questions \
  --header 'Authorization: Bearer <accessToken>' \
  --header 'Content-Type: application/json' \
  --data '{"questionText":"Which runtime executes this API?","options":["Node.js","Ruby"],"correctOptionIndex":0}'

curl --request POST http://localhost:3000/api/admin/quizzes/<quizId>/publish \
  --header 'Authorization: Bearer <accessToken>'
```

Deleting a quiz changes its status to `deleted`; it does not remove questions, attempts, or history. Deleted quizzes are excluded from normal lists but remain available through `status=deleted` for audit purposes. Once the first attempt exists, quiz content is immutable, while soft deletion remains available.

## Taking Quizzes

Quiz and attempt endpoints require a bearer token for a `user` account. Admin accounts remain management-only.

```text
GET  /api/quizzes?page=1&limit=20
POST /api/quizzes/:quizId/attempts
GET  /api/attempts/:id
POST /api/attempts/:id/submission
GET  /api/me/attempts?page=1&limit=20
```

Start an attempt, then submit exactly one answer per question:

```bash
curl --request POST http://localhost:3000/api/quizzes/<quizId>/attempts \
  --header 'Authorization: Bearer <accessToken>'

curl --request POST http://localhost:3000/api/attempts/<attemptId>/submission \
  --header 'Authorization: Bearer <accessToken>' \
  --header 'Content-Type: application/json' \
  --data '{"answers":[{"questionId":"<questionId>","selectedOptionIndex":0}]}'
```

Start and in-progress responses never expose correct option indexes. Submission returns the numeric score, total question count, and per-question correctness. A user may retake a quiz after submitting or expiring the previous attempt, but may have only one active attempt per quiz.

Timed attempts store a fixed deadline when started. Late submissions are rejected and persisted as `expired`; expiration is evaluated when an attempt is started, read, submitted, or listed. No background worker is required. An attempt that began before an admin soft-deletes its quiz may still be completed because its questions remain intact.

## Database Migrations

The application runs pending migrations on startup. For manual migration management while PostgreSQL is available:

```bash
npm run migration:run
npm run migration:revert
```

Generate a migration after changing entities:

```bash
npm run migration:generate -- src/database/migrations/DescribeChange
```

## Quality Checks

```bash
npm run lint
npm test -- --runInBand --watchman=false
npm run test:e2e -- --runInBand --watchman=false
npm run build
```

## Project Structure

```text
src/
├── attempts/       # Safe quiz delivery, attempts, scoring, and history
├── auth/           # Authentication, JWT handling, and authorization
├── common/         # Shared technical building blocks
├── config/         # Validated runtime and database configuration
├── database/       # TypeORM data source and migrations
├── quizzes/        # Admin quiz lifecycle and question management
└── users/          # Users and roles
```

The application is a modular monolith. These domain boundaries keep the initial implementation straightforward while leaving sensible extraction points if independent deployment or scaling is later justified.
