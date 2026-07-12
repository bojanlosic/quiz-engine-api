# Quiz Engine API

A NestJS and PostgreSQL backend for creating quizzes, taking them, and tracking results. The project is being developed as a take-home exercise; the original requirements are preserved in [docs/CHALLENGE.md](docs/CHALLENGE.md), and technical decisions are recorded in [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Current Status

The application and database foundation is complete:

- NestJS 11 and TypeScript
- PostgreSQL 17 and TypeORM
- Explicit database migrations (`synchronize` is disabled)
- Initial entities for users, quizzes, questions, attempts, and answers
- Validated environment configuration
- Local and full-Docker workflows
- Health endpoint at `GET /api/health`

Authentication and feature endpoints will be added in the next phases.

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
├── attempts/       # Quiz attempts, submitted answers, and scoring
├── common/         # Shared technical building blocks
├── config/         # Validated runtime and database configuration
├── database/       # TypeORM data source and migrations
├── quizzes/        # Quiz and question management
└── users/          # Users and roles
```

The application is a modular monolith. These domain boundaries keep the initial implementation straightforward while leaving sensible extraction points if independent deployment or scaling is later justified.
