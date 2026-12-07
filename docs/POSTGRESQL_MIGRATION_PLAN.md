# PostgreSQL Migration Plan

## Decision

Move CommitHub's application data from MongoDB/Mongoose to PostgreSQL, hosted on Neon Free initially, with Prisma ORM 7 and the PostgreSQL driver adapter as the data-access layer.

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
| Repository branches array | migrate persisted branch-name metadata as `TEXT[]`; actual Git refs remain authoritative for branch contents in repository storage |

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
- Six checked-in SQL migrations define the target schema. The original four were deployed to the linked Neon production branch; the two forward-only integrity/index migrations are applied to the disposable validation branch and remain pending on production until the controlled data-import runbook applies them.
- CI uses a disposable PostgreSQL 17 service and applies migrations before tests.

### Phase 2 — data-access migration (implemented; local PostgreSQL suite passed)

- Replace all 17 Mongoose model registrations with Prisma-backed adapters, migrate ObjectId validation to string-ID validation, and remove the Mongoose dependency from the backend. Controllers/services/realtime continue using the familiar model facade while the adapter translates it to Prisma.
- Use PostgreSQL atomic increments for counters and conditional array operations for starring/following/branch metadata. Embedded pull-request review/comment saves lock the parent row with `SELECT ... FOR UPDATE`, merge against the latest JSONB value, and commit in one transaction so concurrent writers do not overwrite one another. Repository deletion updates denormalized user arrays and deletes the relational graph in one transaction. Other multi-row business workflows still require an explicit transaction review when changing their write sequence.
- Preserve API response shape, including string `_id` values, populated user/repository fields, pagination, sorting, dotted-path document writes, and nested JSON projection semantics.
- Preserve case-insensitive email lookup. Keep legacy case-sensitive unique-email semantics; do not add a stricter case-insensitive unique constraint that rejects existing MongoDB records.
- Keep Git filesystem/object operations outside the relational transaction boundary.

### Phase 3 — repeatable data transfer (script implemented; execution pending source access)

- Build an explicit, idempotent migration command that reads MongoDB using a one-time `MONGO_SOURCE_URI` and writes to PostgreSQL using `DATABASE_URL`.
- Copy parent records before dependent records and preserve original ObjectId strings and timestamps.
- Preserve embedded pull-request reviews/comments as JSONB while retaining their embedded IDs and timestamps, avoiding a response-shape change during the first cutover.
- Preserve the existing user arrays as PostgreSQL TEXT[] fields in the first cutover to keep controller/API behavior unchanged; repository deletion removes references in the same PostgreSQL transaction, and the importer verifies every array ID resolves to an existing user or repository before cutover.
- Batch writes with duplicate-safe inserts, defer self-references, preserve scalar Date values and JSONB timestamps, and verify every source ID plus user-array references so interrupted transfers can be rerun without duplicate records.
- Produce per-table source/target counts and fail on missing IDs, foreign-key violations, duplicate/constraint failures, or row-count mismatches. Never log passwords, tokens, or full connection strings.

### Phase 4 — verification (local PostgreSQL suite passed; CI run pending)

- Run the complete existing backend suite against PostgreSQL, plus the model-adapter integration verification. Local validation passed all 622 backend tests across the 24 test files, plus schema/constraint verification, guarded adapter/concurrency verification, nested-populate password redaction, and repository-array cleanup tests; the latest GitHub Actions run must also pass before merge/cutover.
- Add parity tests for auth, repositories, issues, pull requests, reviews, comments, collaborators, organizations, teams, permissions, notifications, activity, tags, and releases.
- Verify all foreign keys, unique constraints, legacy case-sensitive email semantics with case-insensitive login lookup, transaction rollback, concurrent review/comment saves, nested populate password redaction, and repository array cleanup.
- Compare per-table row counts and sampled records before cutover.
- Confirm Git repository data and object storage are unaffected.

### Phase 5 — controlled cutover (waiting on source access and data reconciliation)

- Take a final MongoDB backup/export.
- Freeze application writes before the final full import, take a verified backup/export, run the importer, reconcile source IDs and references, and obtain an explicit go/no-go before changing Render.
- Set Render's `DATABASE_URL` to Neon's pooled URL and the Prisma direct/migration URL as required.
- Deploy, then verify readiness, signup/login, repository CRUD, PR/review flows, permissions, notifications, realtime events, and Git operations.
- Keep `POSTGRES_CUTOVER_ENABLED=false` until data import/count/reference reconciliation is accepted. Enable it only for the controlled deploy.
- Keep MongoDB read-only and retain its verified backup throughout the rollback window. Once PostgreSQL accepts writes, do not simply revert the app to MongoDB: that would lose post-cutover writes. A no-data-loss rollback requires keeping writes frozen while restoring PostgreSQL from a verified snapshot or performing a verified reverse sync to MongoDB before switching back.

### Phase 6 — cleanup (runtime Mongoose removal implemented; final operational cleanup pending cutover)

- Remove the retained `MONGO_URI` source-import variable and MongoDB operational references only after successful import, cutover and rollback-window expiry. The importer may be archived for audit before removal. The live backend no longer depends on Mongoose or MongoDB.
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

The migration is complete only when the converted backend and full integration suite pass against PostgreSQL, frontend sign-in and core collaboration flows pass end-to-end, all source MongoDB data is imported and reconciled, the deployed API is cut over and its auth/collaboration/Git flows are verified, and MongoDB is no longer required at runtime. The current branch does not claim data import or production cutover. Prisma 7.10.1 is supported; Prisma 6 support ended on 19 November 2026, so the migration branch uses Prisma 7 with the PostgreSQL driver adapter and an explicit Prisma config.
