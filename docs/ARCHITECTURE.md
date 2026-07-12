# Architecture and Technical Decisions

## Application Shape

The API is a modular monolith organized around authentication, users, quiz administration, and attempts. This keeps deployment and local review simple while preserving boundaries that could become separate services if independent ownership or scaling justified the operational cost.

Modules communicate through services rather than reaching into another module's repositories. PostgreSQL is the transactional source of truth, and TypeORM schema synchronization is disabled in favor of explicit migrations.

## Authentication and Security

- Authentication owns credentials, Argon2id password verification, JWT creation, and guards; users owns account persistence.
- Public registration always creates the `user` role. Admin creation is an explicit, idempotent seed operation.
- Access tokens are returned in JSON because the API is client-agnostic. A browser-specific client could instead use `Secure`, `HttpOnly`, `SameSite` cookies with CSRF protection.
- Password hashes are excluded from normal database selections and API responses. Login returns the same error for an unknown email and an incorrect password.
- Successful resources are returned directly. Errors use RFC Problem Details with a validation-errors extension.

## Quiz Lifecycle

Quizzes begin as drafts and require at least one valid question before publishing. Deletion changes the status to `deleted` so questions and attempt history remain available for audit. Deleted quizzes are hidden from users and immutable.

Quiz and question content becomes immutable after the first attempt. This preserves historical result fidelity without implementing question-version snapshots in the take-home scope.

## Attempts and Concurrency

- A user can have only one in-progress attempt per quiz, enforced by service logic and a partial unique database index.
- Attempt deadlines are fixed at start. Expiration is evaluated on start, read, submission, and history requests rather than by a background worker.
- Submission locks the attempt row, validates exactly one answer per question, writes answers, calculates the score, and closes the attempt in one transaction.
- Quiz locks coordinate attempt creation with admin mutations. Database constraints remain the final protection against races and invalid state.
- Correct answers are omitted before submission and returned only in the submitted result breakdown.

## Scaling Approach

The stateless API can scale horizontally behind a load balancer with PostgreSQL connection pooling. Published quiz reads are natural cache candidates, while scoring remains synchronous for an immediate deterministic response.

At higher volume, reporting can use read replicas, attempts can be partitioned or archived, and non-critical analytics or notifications can consume `AttemptSubmitted` events emitted through a transactional outbox. Identity, quiz catalog, and attempts/scoring are possible extraction boundaries, but user count alone is not sufficient reason to introduce microservices.

## Testing Strategy

Unit tests cover isolated validation, authentication, authorization, serialization safety, scoring rules, and error mapping. PostgreSQL end-to-end tests cover migrations, locks, lifecycle behavior, ownership, timing, scoring, soft deletion, and OpenAPI generation. No arbitrary coverage threshold is used because transaction-heavy behavior is intentionally verified through the separate integration suite.
