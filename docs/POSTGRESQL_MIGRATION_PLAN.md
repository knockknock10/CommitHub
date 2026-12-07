# PostgreSQL Migration Plan

## Decision

Move CommitHub's application data from MongoDB/Mongoose to PostgreSQL, hosted on Neon Free initially, with Prisma as the data-access layer.

This is a cost-conscious hobby/demo deployment, not an always-on production SLA. Neon's Free compute scales to zero after five minutes of inactivity and wakes on the next connection. The current published Free allowance is 1 GB storage and 100 CU-hours per project per month. The application must tolerate a cold connection and should not rely on synthetic keep-alive traffic.

## Current-state audit

The backend is an Express 5 application using Mongoose 9. The current server blocks HTTP startup on `connectDB()`, and `/api/health/ready` reads Mongoose connection state. Database access is not isolated behind a repository layer: controllers, middleware, services, routes, seeders, realtime code, and tests import Mongoose models or use Mongoose-specific identifiers and query methods.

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
| PullRequest embedded reviews | `pull_request_reviews` |
| PullRequest embedded comments | `pull_request_comments` |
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
| User repositories / followedUsers / starRepo arrays | explicit relation tables such as `user_repositories`, `user_follows`, and `repository_stars` |
| Repository branches array | keep Git refs authoritative for branch contents, but migrate the persisted branch names or explicitly rewrite branch-protection and fork consumers to query Git refs |

Preserve current Mongo ObjectId values as 24-character strings for primary and foreign keys during the first migration. This avoids changing IDs embedded in existing JWTs, API payloads, repository paths, and frontend routes. Add real foreign keys, uniqueness constraints, check constraints, and indexes to match the current Mongoose schema behavior.

## Migration phases

### Phase 0 — inventory and safety (this PR)

- Record the model and query-surface inventory.
- Define the target relational mapping and compatibility requirements.
- Keep MongoDB as the live source of truth.
- Do not change production environment variables or delete MongoDB data.

### Phase 1 — schema and database foundation

- Add Prisma and a PostgreSQL schema for every model and relation above.
- Add checked-in SQL migrations and a database client module.
- Add environment validation for `DATABASE_URL` and the migration/direct URL.
- Add PostgreSQL health/readiness checks without removing the existing MongoDB path yet.
- Add isolated PostgreSQL test setup.

### Phase 2 — data-access migration

- Replace Mongoose model imports and query operations throughout controllers, services, middleware, routes, seeders, realtime code, and tests.
- Use Prisma transactions for operations that currently rely on multiple writes or counters (for example PR numbering, notifications/activity creation, and membership changes).
- Preserve API response shape, including string `_id` values, populated user/repository fields, pagination, sorting, and error semantics.
- Preserve case-insensitive email lookup and uniqueness behavior.
- Keep Git filesystem/object operations outside the relational transaction boundary.

### Phase 3 — repeatable data transfer

- Build an explicit, idempotent migration command that reads MongoDB using a one-time `MONGO_SOURCE_URI` and writes to PostgreSQL using `DATABASE_URL`.
- Copy parent records before dependent records and preserve original ObjectId strings and timestamps.
- Flatten embedded pull-request reviews/comments into their own tables while retaining their original IDs and timestamps.
- Convert user arrays into relation rows.
- Batch writes and use upserts so interrupted transfers can be safely resumed.
- Produce a migration report with source/target counts, orphan checks, duplicate/constraint failures, and per-table status. Never log passwords, tokens, or full connection strings.

### Phase 4 — verification

- Run the existing backend suite against PostgreSQL, not just unit tests against mocks.
- Add parity tests for auth, repositories, issues, pull requests, reviews, comments, collaborators, organizations, teams, permissions, notifications, activity, tags, and releases.
- Verify all foreign keys, unique constraints, case-insensitive email behavior, and transaction rollback.
- Compare per-table row counts and sampled records before cutover.
- Confirm Git repository data and object storage are unaffected.

### Phase 5 — controlled cutover

- Take a final MongoDB backup/export.
- Briefly freeze application writes, run the final incremental/full idempotent import, and validate counts.
- Set Render's `DATABASE_URL` to Neon's pooled URL and the Prisma direct/migration URL as required.
- Deploy, then verify readiness, signup/login, repository CRUD, PR/review flows, permissions, notifications, realtime events, and Git operations.
- Keep MongoDB credentials and backup available for rollback until the PostgreSQL deployment is accepted. Define the rollback procedure before cutover: either a reverse sync of PostgreSQL writes back to MongoDB, or an explicit write-freeze window with the accepted data-loss scope documented.

### Phase 6 — cleanup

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

The migration is complete only when the deployed API uses PostgreSQL exclusively, all persisted model families and relations have been transferred and reconciled, the full backend integration suite passes against PostgreSQL, the frontend sign-in and core collaboration flows work, and MongoDB is no longer required at runtime.
