-- Support user/team and thread-resolution lookups and avoid table scans when
-- parent rows are checked for RESTRICT/CASCADE foreign-key operations.
CREATE INDEX IF NOT EXISTS "collaborators_invitedBy_idx" ON "collaborators"("invitedBy");
CREATE INDEX IF NOT EXISTS "teams_createdBy_idx" ON "teams"("createdBy");
CREATE INDEX IF NOT EXISTS "review_comments_parentComment_idx" ON "review_comments"("parentComment");
CREATE INDEX IF NOT EXISTS "review_comments_resolvedBy_idx" ON "review_comments"("resolvedBy");
