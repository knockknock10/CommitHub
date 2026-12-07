# CommitHub PostgreSQL Migration

## Current state

- Neon project `frosty-frog-80214999`, production branch, is linked in the local workspace.
- Six checked-in Prisma migrations define the target schema. The first four were already deployed to the Neon production branch; the two follow-up integrity/index migrations are pending there and must be applied with `npm run db:migrate:deploy` before the data import. The temporary validation branch has all six applied.
- Prisma ORM 7.10.1 is used with `@prisma/adapter-pg`; the vulnerable pinned `effect@3.20.0` CLI dependency is overridden to the patched `3.22.1`; the CLI reads `DATABASE_URL_UNPOOLED` from `prisma.config.ts`, while the live application uses the pooled `DATABASE_URL`.
- Prisma Client is generated in `backend/generated/prisma` during install. Node.js 22.18 or newer is required for the generated TypeScript client; Render and backend CI are pinned to Node 24.22.1.
- The schema has 17 application tables, matching the 17 persisted Mongoose models.
- IDs remain 24-character strings so Mongo ObjectIds can be retained without changing API/JWT identifiers.
- `DATABASE_URL` is pooled and intended for application traffic; `DATABASE_URL_UNPOOLED` is direct and intended for schema migrations and bulk data transfer.
- The backend runtime is Prisma/PostgreSQL-only: it requires `DATABASE_URL`, uses `DATABASE_URL_UNPOOLED` for schema migration commands, and has no Mongoose dependency. Render has both Neon URLs staged, while the existing `MONGO_URI` is retained for the one-time source import. `POSTGRES_CUTOVER_ENABLED=false` is explicitly set in Render; the converted production server will refuse to start until the import and reconciliation are complete. No production deploy or cutover has been triggered. The existing Render service is currently configured with rootDir `backend`, build command `npm install --omit=dev`, and start command `node server.js`. Before controlled cutover, sync it to this Blueprint's `npm ci --omit=dev` build and `npm start` command. The prestart hook deliberately skips schema migrations unless `POSTGRES_CUTOVER_ENABLED=true`. Keep the current service settings and cutover gate unchanged until the MongoDB import is reconciled.

## Commands

Before running the commands, configure `DATABASE_URL` (Neon pooled URL) and `DATABASE_URL_UNPOOLED` (Neon direct URL) in your local ignored `.env`. Never paste either URL into chat or commit it.

Run from `backend/`:

```bash
node --version  # 24.22.1 (pinned deployment and CI runtime)
npm ci          # runs prisma generate in postinstall
npm run db:migrate:status
npm run db:migrate:deploy
npm run db:verify
NODE_ENV=test COMMIT_HUB_ALLOW_DISPOSABLE_DB_TESTS=1 npm run db:verify-adapter
```

`db:verify` writes temporary records covering all model relations inside one transaction and deliberately rolls the transaction back. `db:verify-adapter` exercises the Prisma-backed model compatibility layer, including document updates/deletes, embedded JSONB projections, atomic counters, concurrent array updates and `$each`; it requires `NODE_ENV=test` and an explicit disposable-database opt-in; never run it against production. The adapter test deletes its temporary rows; do not point it at a database containing user data.

## MongoDB data transfer

The data importer validates a positive batch size and preserves source scalar Date values for PostgreSQL DateTime columns while converting dates only inside JSONB fields. It also rejects missing source timestamps instead of inventing migration-time values.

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

The import connects to PostgreSQL through `DATABASE_URL_UNPOOLED` (falling back to `DATABASE_URL` only if no direct URL is supplied). It uses original ObjectId strings, copies embedded PR reviews/comments into JSONB without changing their embedded `_id` keys, and performs self-reference restoration for repository forks and review-comment threads. It uses batches, skips already imported IDs and performs exact per-table row-count checks after the import. It refuses to write unless `--apply` is explicit. Foreign-key/unique violations stop the run rather than silently dropping invalid records.

## Remaining cutover work

The application code conversion is implemented on this branch: all 17 model entry points use Prisma-backed adapters, Express startup/readiness/shutdown use PostgreSQL, the backend no longer depends on Mongoose, and integration tests now run against PostgreSQL. Local PostgreSQL validation with Prisma 7.10.1 passed all 622 backend tests across the 24 test files, plus schema/constraint, adapter, concurrency, password-redaction and production-cutover-gate verification. A production-only `npm ci --omit=dev` and `npm start` smoke test applied the migrations and returned PostgreSQL readiness successfully; the production dependency audit reports zero vulnerabilities. The Prisma 7 production install/start smoke test passed and `npm audit --omit=dev` reports zero vulnerabilities after the patched Effect override. GitHub Actions must pass on the latest pushed PR head before merge. Source MongoDB data has not yet been imported, and Render has not been deployed or cut over.

Remaining operational sequence:

1. Obtain secure read access to the existing MongoDB source and create a verified backup/export.
2. Freeze writes for the final copy, run the dry-run importer, then execute `--apply` against the Neon production branch.
3. Reconcile exact counts for every table and validate foreign keys, original IDs, and embedded PR reviews/comments.
4. Rotate the Neon database credentials before deployment, then update the pooled and direct Render URLs with the new credentials.
5. Set `POSTGRES_CUTOVER_ENABLED=true` immediately before the controlled deploy. The prestart hook then applies pending Prisma migrations; confirm `/api/health/ready`, and exercise signup/login, repository CRUD, PR/review/merge, collaborators, notifications, realtime and Git filesystem flows.
6. Keep the MongoDB source and backup intact for a rollback window; remove the legacy URI/importer only after production is accepted.

The importer reads MongoDB only; it never modifies or deletes source records. The production Neon branch currently has the complete empty schema (17 application tables, zero application rows). No production cutover is performed by these commands. The source MongoDB URI is not exposed by the Render connection tools available in this workspace, so the data import cannot be run until a secure shell/workflow on the Render service can read its existing `MONGO_URI` or the URI is supplied securely to the import process.
