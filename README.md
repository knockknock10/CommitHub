# Branchline

> The GitHub repository is still named `CommitHub`; Branchline is the product name shown in the app.

Branchline is ....... I'm building to understand how a code-hosting platform works beyond the interface. It brings together repositories, branches, commits, pull requests, code reviews and merge handling in one application.

The frontend is built with React. The backend uses Node.js, Express and Prisma with PostgreSQL (hosted on Neon for the deployed environment), with Socket.IO for live updates.

This project models Git-like workflows inside the application. It does not implement the Git wire protocol and isn't intended to replace GitHub or GitLab.

# Where to start

## Think Yourself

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

## Rest think on ur own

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

# Run it Yourself



## Run the tests


## Current limitations

There are still parts of this project I want to improve:

- Rate limiting is kept in memory, so it isn't suitable for multiple backend instances.
- Socket.IO is running as a single instance; it isn't set up for horizontal scaling.
- Repository content is stored on local disk.
- Search uses PostgreSQL queries rather than a dedicated search service.
- The repository and commit model is Git-like, but it is not a Git server and does not support the Git wire protocol.
- Neon Free compute can scale to zero when idle; the app must tolerate cold starts and monthly usage limits.

I'm continuing to work on the project, so the code and feature set may change.
