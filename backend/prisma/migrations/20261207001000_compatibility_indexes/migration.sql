-- Preserve the case-insensitive email uniqueness enforced by Mongoose collation.
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (lower("email"));

-- Match the Mongo partial unique index: only one open PR per repo/source/target tuple.
CREATE UNIQUE INDEX "pull_requests_open_source_target_key"
ON "pull_requests" ("repository", "sourceRepository", "sourceBranch", "targetBranch")
WHERE "status" = 'open';

-- Keep the enum-like validation previously enforced by Mongoose schemas.
ALTER TABLE "repositories"
  ADD CONSTRAINT "repositories_visibility_check" CHECK ("visibility" IN ('public', 'private'));
ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_visibility_check" CHECK ("visibility" IN ('public', 'private'));
ALTER TABLE "issues"
  ADD CONSTRAINT "issues_status_check" CHECK ("status" IN ('open', 'closed')),
  ADD CONSTRAINT "issues_label_check" CHECK ("label" IN ('bug', 'documentation', 'duplicate', 'enhancement', 'good first issue', 'help wanted', 'question'));
ALTER TABLE "pull_requests"
  ADD CONSTRAINT "pull_requests_status_check" CHECK ("status" IN ('open', 'closed', 'merged'));
ALTER TABLE "branch_protections"
  ADD CONSTRAINT "branch_protections_approvals_check" CHECK ("requiredApprovals" BETWEEN 1 AND 10);
ALTER TABLE "collaborators"
  ADD CONSTRAINT "collaborators_role_check" CHECK ("role" IN ('owner', 'maintainer', 'developer', 'reporter', 'read_only'));
ALTER TABLE "team_repo_permissions"
  ADD CONSTRAINT "team_repo_permissions_role_check" CHECK ("role" IN ('owner', 'maintainer', 'developer', 'reporter', 'read_only'));
ALTER TABLE "organization_memberships"
  ADD CONSTRAINT "organization_memberships_role_check" CHECK ("role" IN ('OWNER', 'ADMIN', 'MEMBER'));
ALTER TABLE "team_memberships"
  ADD CONSTRAINT "team_memberships_role_check" CHECK ("role" IN ('maintainer', 'member'));
ALTER TABLE "releases"
  ADD CONSTRAINT "releases_status_check" CHECK ("status" IN ('draft', 'published'));
ALTER TABLE "review_comments"
  ADD CONSTRAINT "review_comments_side_check" CHECK ("side" IN ('LEFT', 'RIGHT'));
