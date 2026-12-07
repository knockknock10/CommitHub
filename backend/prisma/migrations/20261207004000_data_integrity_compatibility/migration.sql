-- Bring constraints in line with the legacy MongoDB behavior without
-- silently deleting unrelated business data when a user is removed.
ALTER TABLE "pull_requests" DROP CONSTRAINT IF EXISTS "pull_requests_author_fkey";
ALTER TABLE "pull_requests"
  ADD CONSTRAINT "pull_requests_author_fkey"
  FOREIGN KEY ("author") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "organizations" DROP CONSTRAINT IF EXISTS "organizations_owner_fkey";
ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_owner_fkey"
  FOREIGN KEY ("owner") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "collaborators" DROP CONSTRAINT IF EXISTS "collaborators_invitedBy_fkey";
ALTER TABLE "collaborators"
  ADD CONSTRAINT "collaborators_invitedBy_fkey"
  FOREIGN KEY ("invitedBy") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teams" DROP CONSTRAINT IF EXISTS "teams_createdBy_fkey";
ALTER TABLE "teams"
  ADD CONSTRAINT "teams_createdBy_fkey"
  FOREIGN KEY ("createdBy") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- The old Mongo unique email index was case-sensitive. Case-insensitive
-- matching is an auth query behavior, not a case-insensitive unique constraint.
DROP INDEX IF EXISTS "users_email_lower_key";

-- MongoDB did not impose organization/name uniqueness on repositories.
DROP INDEX IF EXISTS "repositories_organization_name_key";

-- Prisma declares these arrays non-null. Enforce that contract in PostgreSQL.
ALTER TABLE "users"
  ALTER COLUMN "repositories" SET DEFAULT ARRAY[]::TEXT[],
  ALTER COLUMN "repositories" SET NOT NULL,
  ALTER COLUMN "followedUsers" SET DEFAULT ARRAY[]::TEXT[],
  ALTER COLUMN "followedUsers" SET NOT NULL,
  ALTER COLUMN "starRepo" SET DEFAULT ARRAY[]::TEXT[],
  ALTER COLUMN "starRepo" SET NOT NULL;
ALTER TABLE "repositories"
  ALTER COLUMN "branches" SET DEFAULT ARRAY[]::TEXT[],
  ALTER COLUMN "branches" SET NOT NULL;

-- Supporting indexes for frequent lookups and cascading FK checks.
CREATE INDEX IF NOT EXISTS "pull_requests_author_idx" ON "pull_requests"("author");
CREATE INDEX IF NOT EXISTS "issues_assignee_idx" ON "issues"("assignee");
CREATE INDEX IF NOT EXISTS "activities_issue_idx" ON "activities"("issue");
CREATE INDEX IF NOT EXISTS "activities_pullRequest_idx" ON "activities"("pullRequest");
CREATE INDEX IF NOT EXISTS "notifications_repository_idx" ON "notifications"("repository");
CREATE INDEX IF NOT EXISTS "notifications_actor_idx" ON "notifications"("actor");

-- Preserve Mongoose required-string validation for issue text fields.
ALTER TABLE "issues"
  ADD CONSTRAINT "issues_title_nonempty_check" CHECK (length(btrim("title")) > 0),
  ADD CONSTRAINT "issues_description_nonempty_check" CHECK (length(btrim("description")) > 0);
