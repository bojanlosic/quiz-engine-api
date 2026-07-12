# Quiz Engine API — Implementation Plan

This document records the technical decisions, delivery phases, and trade-offs for the take-home assignment. It is intentionally concise enough to use as an implementation checklist and as discussion material during the interview.

## Goals

- Deliver all core requirements within the expected 5–8 hour scope.
- Make the project runnable either locally or entirely through Docker.
- Keep the design easy to understand, test, and evolve.
- Demonstrate production-minded decisions without overengineering a take-home task.

## Technical Decisions

### Application

- **NestJS with TypeScript** for explicit modules, dependency injection, validation, guards, and OpenAPI support.
- **Modular monolith** organized around domain capabilities: authentication, users, quizzes, and attempts.
- Modules communicate through service interfaces and do not access another module's repositories directly.

This gives the code clear ownership boundaries. If scale or team ownership later requires separate services, the modules are natural extraction points, while the take-home remains simple to run and debug.

### Persistence

- **PostgreSQL** for relational integrity and transactional quiz submission.
- **TypeORM** with explicit entities and migrations.
- `synchronize` is disabled. Schema changes are reproducible through migrations in every environment.
- UUID primary keys avoid database-generated sequential identifiers leaking through the public API and work well if services are separated later.

### Runtime Modes

1. **Local application:** NestJS runs on the host and PostgreSQL runs through Docker Compose.
2. **Full Docker:** NestJS and PostgreSQL both run through Docker Compose.

Both modes use the same application image, migrations, and environment contract.

## Domain Model

### User

- `id`: UUID
- `email`: unique, normalized email
- `passwordHash`: never returned by the API
- `role`: `admin` or `user`
- timestamps

### Quiz

- `id`: UUID
- `title`, `description`
- `status`: `draft` or `published`
- optional `timeLimitSeconds`
- timestamps

Only published quizzes are visible to regular users. Drafts allow an admin to construct a valid quiz before exposing it.

### Question

- `id`: UUID
- `quizId`: foreign key
- `questionText`
- `options`: JSON array of strings
- `correctOptionIndex`
- `position`: stable display order
- timestamps

Question correctness is omitted from all user-facing quiz responses.

### Attempt

- `id`: UUID
- `userId`, `quizId`: foreign keys
- `status`: `in_progress`, `submitted`, or `expired`
- `startedAt`, optional `submittedAt`
- `score`, `totalQuestions`
- timestamps

Each retake creates a new attempt. A submitted attempt is immutable.

### Attempt Answer

- `id`: UUID
- `attemptId`, `questionId`: foreign keys
- `selectedOptionIndex`
- `isCorrect`

The submitted answer and correctness are stored as a historical record. A future enhancement could snapshot question text and options too, allowing quizzes to be edited without changing old result displays.

## API Outline

### Authentication

- `POST /auth/register`
- `POST /auth/login`

### Admin Quizzes

- `POST /admin/quizzes`
- `GET /admin/quizzes`
- `GET /admin/quizzes/:id`
- `PATCH /admin/quizzes/:id`
- `DELETE /admin/quizzes/:id`
- `POST /admin/quizzes/:quizId/questions`
- `PATCH /admin/quizzes/:quizId/questions/:questionId`
- `DELETE /admin/quizzes/:quizId/questions/:questionId`

### User Quizzes and Attempts

- `GET /quizzes`
- `POST /quizzes/:quizId/attempts`
- `GET /attempts/:id`
- `POST /attempts/:id/submission`
- `GET /me/attempts`

## Correctness and Security Rules

- Hash passwords with a slow password hashing algorithm.
- Use short-lived signed JWT access tokens.
- Apply authentication globally and explicitly mark public routes.
- Enforce roles in guards and ownership again in the service layer.
- Validate request bodies and reject unknown properties.
- Validate that every submitted question belongs to the attempted quiz.
- Reject duplicate question answers, missing answers, invalid option indexes, expired attempts, and repeat submissions.
- Calculate scores server-side; never trust correctness or scores sent by clients.
- Submit an attempt and its answers in one database transaction.
- Add database uniqueness constraints where they protect invariants.

## Delivery Phases and Commit Checkpoints

### 1. Foundation

- Planning and architecture documentation.
- Environment validation and global API configuration.
- TypeORM connection, entities, and initial migration.
- Dockerfile and Docker Compose workflows.
- Health endpoint and verified build/tests.

Suggested commit: `chore: establish application and database foundation`

### 2. Authentication and Authorization

**Status: complete**

- Registration and login.
- Password hashing and JWT strategy.
- Public-route, current-user, and role decorators/guards.
- Admin seed mechanism.
- Authentication tests.

Implemented with Argon2id password hashing, short-lived bearer JWTs, global authentication, reusable role enforcement, and an explicit idempotent admin seed command. Refresh tokens and revocation remain intentionally deferred.

Suggested commit: `feat: add authentication and role authorization`

### 3. Admin Quiz Management

**Status: complete**

- Quiz and question CRUD.
- Validation and publishing rules.
- Admin-only access.
- Service and endpoint tests.

Implemented with explicit publishing, offset pagination, ordered questions, transactional mutation locks, and soft deletion. Deleted quizzes retain their questions and attempt history for audit purposes. Quiz content becomes immutable after its first attempt.

Suggested commit: `feat: add admin quiz management`

### 4. Quiz Attempts and Results

**Status: complete**

- Published quiz listing.
- Attempt creation, safe question responses, and submission.
- Transactional scoring and result history.
- Time limits and retakes.
- Edge-case tests.

Implemented with fixed attempt deadlines, one active attempt per user and quiz, request-driven expiration, ownership enforcement, complete-answer validation, transactional scoring, safe pre-submission responses, and paginated history. Attempts started before soft deletion remain completable.

Suggested commit: `feat: add quiz attempts scoring and history`

### 5. Submission Polish

**Status: complete**

- Swagger examples and descriptions.
- Stable Problem Details-style error responses without wrapping successful resources in a generic envelope.
- Complete README and `.env.example` instructions.
- Review error responses, lint, test, and build.

Implemented with development-only OpenAPI documentation, reusable response schemas, RFC Problem Details, centralized application bootstrap, final reviewer instructions, and documented operational trade-offs.

Suggested commit: `docs: finalize API documentation and setup guide`

## Scale and Evolution Notes

The first scaling step is not automatically microservices. A stateless API can run as multiple replicas behind a load balancer, with PostgreSQL connection pooling and appropriate indexes. Quiz reads can be cached because published quiz content changes infrequently.

At very high submission volume:

- Keep synchronous transactional scoring for the immediate user response.
- Publish an `AttemptSubmitted` event through an outbox for analytics, leaderboards, notifications, and other non-critical work.
- Add idempotency protection to submission requests so retries cannot create duplicate effects.
- Partition or archive attempts by time if the result tables become very large.
- Add read replicas for history and reporting queries while writes stay on the primary.
- Rate-limit authentication and submission endpoints and monitor latency, errors, saturation, and database contention.

Possible service extraction boundaries are Identity, Quiz Catalog, and Attempts/Scoring. Extraction is justified by independent scaling or ownership needs, not merely by anticipated user count.

## Deferred Improvements

The maintained, domain-organized backlog is available in [IMPROVEMENTS.md](IMPROVEMENTS.md). Key themes include:

- Refresh tokens and token revocation.
- Email verification and password reset.
- Question and quiz version snapshots for permanent historical fidelity.
- Randomized question/option ordering.
- Richer question types and partial scoring.
- Asynchronous analytics and leaderboards.
- Production deployment manifests, secrets management, tracing, and CI/CD.
