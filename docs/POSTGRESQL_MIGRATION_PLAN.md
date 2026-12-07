# PostgreSQL Migration Plan

## Decision

Move CommitHub's application data from MongoDB/Mongoose to PostgreSQL, hosted on Neon Free initially, with Prisma as the data-access layer.

This is a cost-conscious hobby/demo deployment, not an always-on production SLA. Neon's Free compute scales to zero after five minutes of inactivity and wakes on the next connection. The current published Free allowance is 1 GB storage and 100 CU-hours per project per month. The application must tolerate a cold connection and should not rely on synthetic keep-alive traffic.

## Current-state audit

The backend is an Express 5 application. The migration branch replaces the live Mongoose dependency with Prisma-backed model adapters, keeps the same controller-facing model methods while translating them to Prisma queries, and changes server startup/readiness/shutdown to PostgreSQL. The one-time importer uses the official MongoDB driver only to read the legacy source. Integration tests now use isolated PostgreSQL cleanup and no longer require a MongoDB service.

The current model inventory contains 17 persisted model families:

- `User`
- `Repository`
- `PullRequest`
- `Issue`
- `Comment`
- `ReviewComment`
- `Activity`
- `Notification`
- `Collaborator`
- `BranchProtection`
- `Release`
- `Tag`
- `Organization`
- `OrganizationMembership`
- `Team`
- `TeamMembership`
- `TeamRepoPermission`

There are also Mongoose-specific references in shared access utilities, controllers, health checks, seeders, and the existing test harness. This is a cross-cutting migration; swapping the connection string or replacing Mongoose with a SQL client alone is not sufficient.

## Target architecture

- React/Vite frontend remains unchanged and continues calling the existing Express API.
- Express 5 remains the API and authentication boundary.
- Neon hosts managed PostgreSQL.
- Prisma owns the relational schema, migrations, generated client, and typed queries.
- Existing JWT + bcrypt authentication remains in place. Do not introduce Supabase Auth or change token semantics as part of this migration.
- Git-like repository contents, objects, refs, and working trees remain in the existing filesystem/object-storage layer. PostgreSQL stores application metadata, not Git object data.
- Runtime uses Neon's pooled connection string. Schema migration/deployment commands use a direct connection string where required by the chosen Prisma version.

## Relational mapping

| Existing Mongo model | PostgreSQL table / treatment |
| --- | --- |
| User | `users` |
| Repository | `repositories` |
| PullRequest | `pull_requests` |
| PullRequest embedded reviews | JSONB `pull_requests.reviews` (preserves embedded IDs and timestamps) |
| PullRequest embedded comments | JSONB `pull_requests.comments` (preserves embedded IDs and timestamps) |
| Issue | `issues` |
| Comment | `issue_comments` |
| ReviewComment | `review_comments` (self-referencing parent for threads) |
| Activity | `activities` |
| Notification | `notifications` |
| Collaborator | `collaborators` |
| BranchProtection | `branch_protections` |
| Release | `releases` |
| Tag | `tags` |
| Organization | `organizations` |
| OrganizationMembership | `organization_memberships` |
| Team | `teams` |
| TeamMembership | `team_memberships` |
| TeamRepoPermission | `team_repo_permissions` |
| User repositories / followedUsers / starRepo arrays | `TEXT[]` columns retained initially to preserve the current model/API shape |
| Repository branches array | `TEXT[]` compatibility metadata; actual Git refs remain authoritative in repository storage |

Preserve current Mongo ObjectId values as 24-character strings for primary and foreign keys during the first migration. This avoids changing IDs embedded in existing JWTs, API payloads, repository paths, and frontend routes. Add real foreign keys, uniqueness constraints, check constraints, and indexes to match the current Mongoose schema behavior.

## Migration phases

### Phase 0 — inventory and safety (completed)

- Record the model and query-surface inventory.
- Define the target relational mapping and compatibility requirements.
- Keep MongoDB as the live source of truth.
- Do not change production environment variables or delete MongoDB data.

### Phase 1 — schema and database foundation (implemented on this branch)

- Add Prisma and a PostgreSQL schema for every model and relation above.
- Add checked-in SQL migrations and a database client module.
- Add environment validation for `DATABASE_URL` and the migration/direct URL.
- PostgreSQL health/readiness and Prisma connection lifecycle replace Mongoose in the application runtime.
- Four checked-in SQL migrations are deployed to the linked Neon branch.
- CI uses a disposable PostgreSQL 17 service and applies migrations before tests.

### Phase 2 — data-access migration (compatibility adapter implemented; CI verification required)

- Replace all 17 Mongoose model registrations with Prisma-backed adapters, migrate ObjectId validation to string-ID validation, and remove the Mongoose dependency from the backend. Controllers/services/realtime continue using the familiar model facade while the adapter translates it to Prisma.
- Use Prisma transactions for operations that currently rely on multiple writes or counters (for example PR numbering, notifications/activity creation, and membership changes).
- Preserve API response shape, including string `_id` values, populated user/repository fields, pagination, sorting, and error semantics.
- Preserve case-insensitive email lookup and uniqueness behavior.
- Keep Git filesystem/object operations outside the relational transaction boundary.

### Phase 3 — repeatable data transfer (script implemented; execution pending source access)

- Build an explicit, idempotent migration command that reads MongoDB using a one-time `MONGO_SOURCE_URI` and writes to PostgreSQL using `DATABASE_URL`.
- Copy parent records before dependent records and preserve original ObjectId strings and timestamps.
- Preserve embedded pull-request reviews/comments as JSONB while retaining their embedded IDs and timestamps, avoiding a response-shape change during the first cutover.
- Convert user arrays into relation rows.
- Batch writes and use upserts so interrupted transfers can be safely resumed.
- Produce a migration report with source/target counts, orphan checks, duplicate/constraint failures, and per-table status. Never log passwords, tokens, or full connection strings.

### Phase 4 — verification (in progress)

- Run the complete existing backend suite against PostgreSQL, plus the model-adapter integration verification; CI must pass before cutover.
- Add parity tests for auth, repositories, issues, pull requests, reviews, comments, collaborators, organizations, teams, permissions, notifications, activity, tags, and releases.
- Verify all foreign keys, unique constraints, case-insensitive email behavior, and transaction rollback.
- Compare per-table row counts and sampled records before cutover.
- Confirm Git repository data and object storage are unaffected.

### Phase 5 — controlled cutover (not started)

- Take a final MongoDB backup/export.
- Briefly freeze application writes, run the final incremental/full idempotent import, and validate counts.
- Set Render's `DATABASE_URL` to Neon's pooled URL and the Prisma direct/migration URL as required.
- Deploy, then verify readiness, signup/login, repository CRUD, PR/review flows, permissions, notifications, realtime events, and Git operations.
- Keep MongoDB credentials and backup available for rollback until the PostgreSQL deployment is accepted.

### Phase 6 — cleanup (runtime Mongoose removal is implemented on this branch; final operational cleanup pending cutover)

- Remove Mongoose dependencies, Mongo connection code, Mongo-only tests/configuration, and `MONGO_URI` requirement only after successful cutover.
- Update README, deployment docs, seed scripts, and environment examples.
- Retain a documented rollback window and archive the final export securely.

## Non-negotiable compatibility and safety rules

1. No destructive MongoDB operation is part of this migration.
2. No production cutover before PostgreSQL integration tests and data reconciliation pass.
3. Never commit database URLs, credentials, exported user data, or production dumps.
4. Keep the existing JWT/bcrypt contract and public API routes stable.
5. Preserve all IDs during the first migration; ID redesign is explicitly out of scope.
6. Do not use a free-tier keep-alive ping as a fake availability guarantee.
7. Treat Neon Free cold starts and monthly compute/egress/storage quotas as expected operating constraints.

## Exit criteria

The migration is complete only when the converted backend and full integration suite pass against PostgreSQL, all source MongoDB data is imported and reconciled, the deployed API is cut over and its auth/collaboration/Git flows are verified, and MongoDB is no longer required at runtime. The current branch does not claim data import or production cutover.
