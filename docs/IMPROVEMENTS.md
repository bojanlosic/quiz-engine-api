# Potential Improvements

This backlog records production-oriented extensions that were intentionally deferred to keep the take-home focused. Items are grouped by domain rather than presented as commitments for the current implementation.

## Authentication and Users

- Add refresh-token rotation, revocation, email verification, password recovery, and account deactivation.
- Check passwords against breached-password datasets and tune Argon2 costs for deployment hardware.
- Add distributed rate limiting and abuse detection for registration and login.
- Support a browser session mode using secure HTTP-only cookies and CSRF protection.

## Quiz Administration

- Introduce explicit quiz and question versions so published content can evolve without freezing after the first attempt.
- Add archival and restore workflows distinct from soft deletion.
- Support bulk question import, manual reordering, randomized ordering, richer question types, and partial scoring.
- Record admin audit events for publishing, deletion, and content changes.

## Attempts and Results

- Add idempotency keys for retry-safe submission across unreliable networks.
- Snapshot question text and options per attempt for permanent historical fidelity.
- Add an explicit abandon-attempt flow and optional scheduled expiry processing.
- Build leaderboards, aggregate reporting, exports, and configurable retake policies.

## Database and Performance

- Add production connection pooling and tune pool sizes from measured concurrency.
- Cache published quiz catalogs with explicit invalidation on lifecycle changes.
- Use read replicas for history and reporting queries.
- Partition or archive large attempt tables by time and validate indexing with production query plans.

## Events and Service Evolution

- Implement a transactional outbox and publish `AttemptSubmitted` events for analytics, notifications, and leaderboards.
- Extract Identity, Quiz Catalog, or Attempts/Scoring only when team ownership, deployment cadence, or independent scaling requires it.
- Add contract versioning before external clients depend on independently deployed services.

## Operations and Delivery

- Add structured logging, metrics, tracing, alerting, dashboards, and database-contention monitoring.
- Use managed secrets, TLS termination, deployment manifests, automated backups, and restore drills.
- Add CI/CD with lint, unit tests, PostgreSQL integration tests, image scanning, and migration checks.
- Add distributed rate-limit storage, a web application firewall, dependency scanning, and automated security review.
