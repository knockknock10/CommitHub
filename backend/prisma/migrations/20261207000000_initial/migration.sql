-- CreateTable
CREATE TABLE "users" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "userName" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "bio" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "repositories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "followedUsers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "starRepo" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repositories" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "visibility" TEXT NOT NULL DEFAULT 'public',
    "owner" VARCHAR(24),
    "organization" VARCHAR(24),
    "upstreamRepository" VARCHAR(24),
    "stars" INTEGER NOT NULL DEFAULT 0,
    "forks" INTEGER NOT NULL DEFAULT 0,
    "branches" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "prCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repositories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pull_requests" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "number" INTEGER NOT NULL,
    "repository" VARCHAR(24) NOT NULL,
    "sourceRepository" VARCHAR(24),
    "author" VARCHAR(24) NOT NULL,
    "sourceBranch" TEXT NOT NULL,
    "targetBranch" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'open',
    "reviews" JSONB NOT NULL DEFAULT '[]',
    "comments" JSONB NOT NULL DEFAULT '[]',
    "mergedAt" TIMESTAMP(3),
    "mergedBy" VARCHAR(24),
    "mergeSourceCommitId" TEXT,
    "mergeCommitId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pull_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issues" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "repository" VARCHAR(24) NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'bug',
    "author" VARCHAR(24),
    "assignee" VARCHAR(24),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issue_comments" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "content" TEXT NOT NULL,
    "author" VARCHAR(24) NOT NULL,
    "issue" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "issue_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_comments" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "pullRequest" VARCHAR(24) NOT NULL,
    "repository" VARCHAR(24) NOT NULL,
    "author" VARCHAR(24) NOT NULL,
    "commit" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "line" INTEGER,
    "side" TEXT NOT NULL DEFAULT 'RIGHT',
    "body" TEXT NOT NULL,
    "parentComment" VARCHAR(24),
    "review" VARCHAR(24),
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedBy" VARCHAR(24),
    "resolvedAt" TIMESTAMP(3),
    "outdated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "actor" VARCHAR(24) NOT NULL,
    "type" TEXT NOT NULL,
    "repository" VARCHAR(24) NOT NULL,
    "issue" VARCHAR(24),
    "pullRequest" VARCHAR(24),
    "tag" VARCHAR(24),
    "release" VARCHAR(24),
    "commitId" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "recipient" VARCHAR(24) NOT NULL,
    "actor" VARCHAR(24) NOT NULL,
    "type" TEXT NOT NULL,
    "repository" VARCHAR(24) NOT NULL,
    "issue" VARCHAR(24),
    "pullRequest" VARCHAR(24),
    "comment" VARCHAR(24),
    "release" VARCHAR(24),
    "read" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collaborators" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "repository" VARCHAR(24) NOT NULL,
    "user" VARCHAR(24) NOT NULL,
    "role" TEXT NOT NULL,
    "invitedBy" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collaborators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_protections" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "repository" VARCHAR(24) NOT NULL,
    "branch" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "requiredApprovals" INTEGER NOT NULL DEFAULT 1,
    "dismissStaleReviews" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_protections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "releases" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "repository" VARCHAR(24) NOT NULL,
    "tagName" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "author" VARCHAR(24) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "repository" VARCHAR(24) NOT NULL,
    "name" TEXT NOT NULL,
    "commitId" TEXT NOT NULL,
    "creator" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "avatar" TEXT NOT NULL DEFAULT '',
    "visibility" TEXT NOT NULL DEFAULT 'public',
    "owner" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_memberships" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "organization" VARCHAR(24) NOT NULL,
    "user" VARCHAR(24) NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "name" TEXT NOT NULL,
    "organization" VARCHAR(24) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "createdBy" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_memberships" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "team" VARCHAR(24) NOT NULL,
    "user" VARCHAR(24) NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_repo_permissions" (
    "id" VARCHAR(24) NOT NULL DEFAULT substring(replace(gen_random_uuid()::text, '-'::text, ''::text), 1, 24),
    "repository" VARCHAR(24) NOT NULL,
    "team" VARCHAR(24) NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_repo_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_userName_key" ON "users"("userName");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "repositories_owner_upstreamRepository_createdAt_idx" ON "repositories"("owner", "upstreamRepository", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "repositories_organization_upstreamRepository_createdAt_idx" ON "repositories"("organization", "upstreamRepository", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "repositories_organization_name_idx" ON "repositories"("organization", "name");

-- CreateIndex
CREATE INDEX "pull_requests_repository_status_number_idx" ON "pull_requests"("repository", "status", "number" DESC);

-- CreateIndex
CREATE INDEX "pull_requests_repository_sourceRepository_sourceBranch_targ_idx" ON "pull_requests"("repository", "sourceRepository", "sourceBranch", "targetBranch", "status");

-- CreateIndex
CREATE UNIQUE INDEX "pull_requests_repository_number_key" ON "pull_requests"("repository", "number");

-- CreateIndex
CREATE INDEX "issues_repository_status_createdAt_idx" ON "issues"("repository", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "issue_comments_issue_createdAt_idx" ON "issue_comments"("issue", "createdAt");

-- CreateIndex
CREATE INDEX "review_comments_pullRequest_filePath_line_idx" ON "review_comments"("pullRequest", "filePath", "line");

-- CreateIndex
CREATE INDEX "review_comments_pullRequest_resolved_createdAt_idx" ON "review_comments"("pullRequest", "resolved", "createdAt");

-- CreateIndex
CREATE INDEX "review_comments_pullRequest_parentComment_idx" ON "review_comments"("pullRequest", "parentComment");

-- CreateIndex
CREATE INDEX "review_comments_repository_author_createdAt_idx" ON "review_comments"("repository", "author", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "activities_repository_createdAt_idx" ON "activities"("repository", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "activities_actor_createdAt_idx" ON "activities"("actor", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "activities_createdAt_idx" ON "activities"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "notifications_recipient_createdAt_idx" ON "notifications"("recipient", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notifications_recipient_read_idx" ON "notifications"("recipient", "read");

-- CreateIndex
CREATE INDEX "collaborators_user_repository_idx" ON "collaborators"("user", "repository");

-- CreateIndex
CREATE UNIQUE INDEX "collaborators_repository_user_key" ON "collaborators"("repository", "user");

-- CreateIndex
CREATE UNIQUE INDEX "branch_protections_repository_branch_key" ON "branch_protections"("repository", "branch");

-- CreateIndex
CREATE INDEX "releases_repository_createdAt_idx" ON "releases"("repository", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "tags_repository_name_key" ON "tags"("repository", "name");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE INDEX "organizations_owner_idx" ON "organizations"("owner");

-- CreateIndex
CREATE INDEX "organization_memberships_user_organization_idx" ON "organization_memberships"("user", "organization");

-- CreateIndex
CREATE UNIQUE INDEX "organization_memberships_organization_user_key" ON "organization_memberships"("organization", "user");

-- CreateIndex
CREATE UNIQUE INDEX "teams_organization_name_key" ON "teams"("organization", "name");

-- CreateIndex
CREATE UNIQUE INDEX "team_memberships_team_user_key" ON "team_memberships"("team", "user");

-- CreateIndex
CREATE UNIQUE INDEX "team_repo_permissions_repository_team_key" ON "team_repo_permissions"("repository", "team");

-- AddForeignKey
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_owner_fkey" FOREIGN KEY ("owner") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_organization_fkey" FOREIGN KEY ("organization") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_upstreamRepository_fkey" FOREIGN KEY ("upstreamRepository") REFERENCES "repositories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pull_requests" ADD CONSTRAINT "pull_requests_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pull_requests" ADD CONSTRAINT "pull_requests_sourceRepository_fkey" FOREIGN KEY ("sourceRepository") REFERENCES "repositories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pull_requests" ADD CONSTRAINT "pull_requests_author_fkey" FOREIGN KEY ("author") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pull_requests" ADD CONSTRAINT "pull_requests_mergedBy_fkey" FOREIGN KEY ("mergedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issues" ADD CONSTRAINT "issues_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issues" ADD CONSTRAINT "issues_author_fkey" FOREIGN KEY ("author") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issues" ADD CONSTRAINT "issues_assignee_fkey" FOREIGN KEY ("assignee") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_comments" ADD CONSTRAINT "issue_comments_author_fkey" FOREIGN KEY ("author") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_comments" ADD CONSTRAINT "issue_comments_issue_fkey" FOREIGN KEY ("issue") REFERENCES "issues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_comments" ADD CONSTRAINT "review_comments_pullRequest_fkey" FOREIGN KEY ("pullRequest") REFERENCES "pull_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_comments" ADD CONSTRAINT "review_comments_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_comments" ADD CONSTRAINT "review_comments_author_fkey" FOREIGN KEY ("author") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_comments" ADD CONSTRAINT "review_comments_parentComment_fkey" FOREIGN KEY ("parentComment") REFERENCES "review_comments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_comments" ADD CONSTRAINT "review_comments_resolvedBy_fkey" FOREIGN KEY ("resolvedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_actor_fkey" FOREIGN KEY ("actor") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_issue_fkey" FOREIGN KEY ("issue") REFERENCES "issues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_pullRequest_fkey" FOREIGN KEY ("pullRequest") REFERENCES "pull_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_tag_fkey" FOREIGN KEY ("tag") REFERENCES "tags"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_release_fkey" FOREIGN KEY ("release") REFERENCES "releases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_fkey" FOREIGN KEY ("recipient") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actor_fkey" FOREIGN KEY ("actor") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_issue_fkey" FOREIGN KEY ("issue") REFERENCES "issues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_pullRequest_fkey" FOREIGN KEY ("pullRequest") REFERENCES "pull_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_comment_fkey" FOREIGN KEY ("comment") REFERENCES "issue_comments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_release_fkey" FOREIGN KEY ("release") REFERENCES "releases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collaborators" ADD CONSTRAINT "collaborators_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collaborators" ADD CONSTRAINT "collaborators_user_fkey" FOREIGN KEY ("user") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collaborators" ADD CONSTRAINT "collaborators_invitedBy_fkey" FOREIGN KEY ("invitedBy") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_protections" ADD CONSTRAINT "branch_protections_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "releases" ADD CONSTRAINT "releases_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "releases" ADD CONSTRAINT "releases_author_fkey" FOREIGN KEY ("author") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_creator_fkey" FOREIGN KEY ("creator") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_owner_fkey" FOREIGN KEY ("owner") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_memberships" ADD CONSTRAINT "organization_memberships_organization_fkey" FOREIGN KEY ("organization") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_memberships" ADD CONSTRAINT "organization_memberships_user_fkey" FOREIGN KEY ("user") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_organization_fkey" FOREIGN KEY ("organization") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_team_fkey" FOREIGN KEY ("team") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_user_fkey" FOREIGN KEY ("user") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_repo_permissions" ADD CONSTRAINT "team_repo_permissions_repository_fkey" FOREIGN KEY ("repository") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_repo_permissions" ADD CONSTRAINT "team_repo_permissions_team_fkey" FOREIGN KEY ("team") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

