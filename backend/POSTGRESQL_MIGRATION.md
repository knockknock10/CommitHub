# CommitHub PostgreSQL Migration

## Current state

- Neon project `frosty-frog-80214999`, production branch, is linked in the local workspace.
- PostgreSQL schema is deployed through three checked-in Prisma migrations.
- The schema has 17 application tables, matching the 17 persisted Mongoose models.
- IDs remain 24-character strings so Mongo ObjectIds can be retained without changing API/JWT identifiers.
- `DATABASE_URL` is pooled and intended for application traffic; `DATABASE_URL_UNPOOLED` is direct and intended for schema migrations and bulk data transfer.
- The live Express application still starts with `MONGO_URI` and controllers still use Mongoose. Do not remove the MongoDB service or switch Render's runtime yet.

## Commands

Run from `backend/`:

```bash
npm ci
npm run db:generate
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:verify
npm run db:verify-adapter
```

`db:verify` writes temporary records covering all model relations inside one transaction and deliberately rolls the transaction back. `db:verify-adapter` exercises the Prisma-backed model compatibility layer, including atomic counters, and is restricted to `NODE_ENV=test` against a disposable PostgreSQL database. The adapter test deletes its temporary rows; do not point it at a database containing user data.

## MongoDB data transfer

The source MongoDB connection is intentionally separate from the target Neon credentials. Provide it as `MONGO_SOURCE_URI` through a secure local environment or secret manager; on the existing Render host it can use the already-configured `MONGO_URI`. Never commit either value.

1. Take a MongoDB backup/export and pause application writes for the final cutover window.
2. Ensure `DATABASE_URL` and `DATABASE_URL_UNPOOLED` point to the target Neon project and all Prisma migrations are deployed.
3. Run a read-only count/dry run:

   ```bash
   MONGO_SOURCE_URI='(provided securely)' npm run db:import:mongodb
   ```

4. Review source document counts and ensure the source app is write-frozen. Run the idempotent import:

   ```bash
   MONGO_SOURCE_URI='(provided securely)' npm run db:import:mongodb -- --apply
   ```

5. Compare per-model source/target counts and verify references. Keep the Mongo backup and source intact until cutover is accepted.

The import uses original ObjectId strings, copies embedded PR reviews/comments into JSONB without changing their embedded `_id` keys, and performs self-reference restoration for repository forks and review-comment threads. It uses batches and can be rerun after interruption. It refuses to write unless `--apply` is explicit.

## Remaining cutover work

The API conversion is not complete. The server boot sequence, readiness endpoint, authentication, authorization, controllers, service helpers, realtime handlers, seed scripts, and integration tests still use Mongoose-specific queries and document methods. The source audit found Mongoose query usage across 65 backend files and 606 query/API reference lines. Do not route traffic to Neon until these are migrated to Prisma and API behavior is covered by PostgreSQL-backed tests.

Recommended sequence:

1. Convert authentication/users and repository access first, retaining JWT and bcrypt contracts.
2. Convert repositories, collaborators, organizations, teams, and permissions.
3. Convert issues/comments, pull requests/reviews, releases/tags, activity, and notifications.
4. Convert realtime, health/readiness, seeders, and test helpers.
5. Run the full API test suite against PostgreSQL, then execute the Mongo import and reconciliation.
6. Deploy the Prisma-backed API, validate signup/login and core repository/PR flows, and only then remove Mongoose and `MONGO_URI`.

The migration scripts do not modify MongoDB. No production cutover is performed by these commands.
