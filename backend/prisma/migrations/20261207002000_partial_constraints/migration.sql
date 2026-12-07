-- PostgreSQL treats NULL values as distinct in unique indexes. Coalesce the
-- optional fork source to match MongoDB's compound unique index semantics.
DROP INDEX IF EXISTS "pull_requests_open_source_target_key";
CREATE UNIQUE INDEX "pull_requests_open_source_target_key"
ON "pull_requests" (
  "repository",
  coalesce("sourceRepository", ''),
  "sourceBranch",
  "targetBranch"
)
WHERE "status" = 'open';

-- Match the existing partial unique repository organization/name index.
CREATE UNIQUE INDEX "repositories_organization_name_key"
ON "repositories" ("organization", "name")
WHERE "organization" IS NOT NULL;

-- Mongoose permits side=null for imported review comments.
ALTER TABLE "review_comments" ALTER COLUMN "side" DROP NOT NULL;

ALTER TABLE "activities"
  ADD CONSTRAINT "activities_type_check" CHECK ("type" IN (
    'REPOSITORY_CREATED', 'BRANCH_CREATED', 'COMMIT_CREATED', 'ISSUE_CREATED',
    'ISSUE_COMMENTED', 'PR_CREATED', 'PR_COMMENTED', 'PR_REVIEWED', 'PR_APPROVED',
    'PR_CHANGES_REQUESTED', 'PR_MERGED', 'PR_CLOSED', 'PR_REOPENED', 'TAG_CREATED',
    'RELEASE_PUBLISHED', 'REPOSITORY_STARRED', 'REPOSITORY_FORKED', 'COLLABORATOR_ADDED',
    'COLLABORATOR_UPDATED', 'COLLABORATOR_REMOVED'
  ));

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_type_check" CHECK ("type" IN (
    'ISSUE_CREATED', 'ISSUE_COMMENTED', 'PR_CREATED', 'PR_COMMENTED', 'PR_REVIEWED',
    'PR_APPROVED', 'PR_CHANGES_REQUESTED', 'PR_REVIEW_REQUIREMENTS_MET', 'PR_MERGED',
    'PR_CLOSED', 'PR_REOPENED', 'MENTION', 'REPOSITORY_STARRED', 'RELEASE_PUBLISHED',
    'REPOSITORY_FORKED'
  ));
