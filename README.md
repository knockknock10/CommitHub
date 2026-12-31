# Branchline

> The GitHub repository is still named `CommitHub`; Branchline is the product name shown in the app.

Branchline is a full-stack project I'm building to understand how a code-hosting platform works beyond the interface. It brings together repositories, branches, commits, pull requests, code reviews and merge handling in one application.

The frontend is built with React. The backend uses Node.js, Express and Prisma with PostgreSQL (hosted on Neon for the deployed environment), with Socket.IO for live updates.

This project models Git-like workflows inside the application. It does not implement the Git wire protocol and isn't intended to replace GitHub or GitLab.

## Where to start

To try the review workflow, create a repository and a branch, change a file, then open a pull request. Require an approval on the target branch and check merge eligibility before and after a second account approves the change.

For the database migration, start with [the implementation and compatibility decisions in PR #266](https://github.com/knockknock10/CommitHub/pull/266). The backend retains existing 24-character IDs so existing references survive the move to PostgreSQL. The [migration runbook](backend/POSTGRESQL_MIGRATION.md) covers the separate data import and production cutover.

[Local setup](#run-it-locally) · [Test database and checks](#run-the-tests) · [Storage and scaling limits](#current-limitations)

## What it can do

- Create public and private repositories and browse their files.
- Create branches, record commits and compare branches.
- Open pull requests, review changes and leave inline comments.
- Check merge eligibility and resolve conflicts.
- Set branch protection rules and required approvals.
- Manage collaborators, organisations and teams with different roles.
- View notifications and activity updates.
- Receive live updates for repository and pull-request activity.

## How it is put together

```text
React frontend
     |
     | REST API and Socket.IO
     v
Express backend
     |
     +---- Controllers and services
     +---- JWT authentication and permission checks
     +---- Repository and merge logic
     +---- Prisma data-access layer
     |       |
     |       +---- PostgreSQL (Neon)
     |
     +---- Local repository file storage
```

The backend keeps request handling, permission checks and repository operations in separate parts of the code. PostgreSQL stores application metadata. Repository files, Git objects and working trees remain in the existing filesystem storage layer. The AWS S3 SDK is present in the project, but S3 is not the primary repository-content store.

## Main tools

| Part | Tools |
| --- | --- |
| Frontend | React 19, Vite, React Router, Axios |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL, Prisma 7, Neon |
| Live updates | Socket.IO |
| Authentication | JWT, bcrypt |
| Tests | Node.js test runner, PostgreSQL 17 |
| Development | Docker Compose |

## Run it locally

You need Node.js 22.18 or newer, npm and Docker. Prisma 7 uses the native TypeScript type-stripping support in modern Node.js.

Start PostgreSQL from the repository root:

```bash
docker compose up -d
```

Copy `backend/.env.example` to `backend/.env` and replace the local secret values:

```env
PORT=5001
DATABASE_URL=postgresql://commithub:password@localhost:5432/commithub?schema=public
DATABASE_URL_UNPOOLED=postgresql://commithub:password@localhost:5432/commithub?schema=public
JWT_SECRET=replace-this-with-a-local-secret
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
REPO_STORAGE_ROOT=/tmp/commithub-repos
```

Install dependencies (Prisma Client is generated automatically), then apply the database migrations:

```bash
cd backend
npm ci
npm run db:migrate:deploy
npm run dev
```

In another terminal, create `commithub-frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5001/api
```

Then start the frontend:

```bash
cd commithub-frontend
npm ci
npm run dev
```

The backend `npm start` command automatically applies pending Prisma migrations before starting the server. The backend runs on port 5001 and Vite serves the frontend at http://localhost:5173/CommitHub/ (the app is built for the `/CommitHub/` base path used on GitHub Pages).

In production, `CORS_ORIGIN` must explicitly list every allowed frontend origin, separated by commas (for example, `https://knockknock10.github.io,https://commit-hub.netlify.app`). Use origins only: omit `/CommitHub/` and other paths. Invalid or missing values prevent startup. Host casing, default ports and a trailing slash are normalized; duplicates are ignored. Wildcards and implicit Netlify preview access are not supported: add a preview's exact origin when needed. HTTP, Socket.IO polling and WebSocket handshakes use the same policy. Development allows any origin only when the setting is empty. Requests without an Origin header remain usable by CLI clients; JWT and repository permissions still apply.

## Run the tests

The backend integration suite truncates its configured PostgreSQL database between test files. **Never point tests at a database containing data you need to keep.** Create a separate disposable database first:

```bash
docker exec commithub-postgres psql -U commithub -d postgres -c 'CREATE DATABASE commithub_test'
```

Apply migrations to that test database and run the suite:

```bash
cd backend
DATABASE_URL='postgresql://commithub:password@localhost:5432/commithub_test?schema=public' \
DATABASE_URL_UNPOOLED='postgresql://commithub:password@localhost:5432/commithub_test?schema=public' \
 npm run db:migrate:deploy

DATABASE_URL='postgresql://commithub:password@localhost:5432/commithub_test?schema=public' \
DATABASE_URL_UNPOOLED='postgresql://commithub:password@localhost:5432/commithub_test?schema=public' \
NODE_ENV=test npm test
```

The Prisma adapter verification also writes temporary rows and is intended only for a disposable PostgreSQL database:

```bash
DATABASE_URL='postgresql://commithub:password@localhost:5432/commithub_test?schema=public' \
DATABASE_URL_UNPOOLED='postgresql://commithub:password@localhost:5432/commithub_test?schema=public' \
NODE_ENV=test npm run db:verify-adapter
```

Frontend checks (also run in CI): `cd commithub-frontend && npm run lint && npm run build`.

## MongoDB data import

The application runtime no longer uses MongoDB or Mongoose. The one-time importer still needs read access to the legacy MongoDB source so existing records can be copied. Use `MONGO_SOURCE_URI` only for the importer, keep it in a local ignored environment file or a secret manager, and never commit it.

Production has an explicit safety gate: the backend refuses to start against PostgreSQL until `POSTGRES_CUTOVER_ENABLED=true`. Keep it false until the MongoDB backup, import and row/reference reconciliation are complete. Before importing, pause writes for the final copy. Review the runbook in [`backend/POSTGRESQL_MIGRATION.md`](backend/POSTGRESQL_MIGRATION.md). The importer starts in read-only dry-run mode; `--apply` is required before it writes to PostgreSQL.

## Current limitations

There are still parts of this project I want to improve:

- Rate limiting is kept in memory, so it isn't suitable for multiple backend instances.
- Socket.IO is running as a single instance; it isn't set up for horizontal scaling.
- Repository content is stored on local disk.
- Search uses PostgreSQL queries rather than a dedicated search service.
- The repository and commit model is Git-like, but it is not a Git server and does not support the Git wire protocol.
- Neon Free compute can scale to zero when idle; the app must tolerate cold starts and monthly usage limits.

I'm continuing to work on the project, so the code and feature set may change.
