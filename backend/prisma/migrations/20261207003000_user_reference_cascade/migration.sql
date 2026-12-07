-- A deleted user must not leave PRs or organizations with an invalid owner.
-- MongoDB previously allowed dangling references; PostgreSQL uses cascading
-- deletes so user removal remains deterministic and test cleanup is reliable.
ALTER TABLE "pull_requests" DROP CONSTRAINT "pull_requests_author_fkey";
ALTER TABLE "pull_requests"
  ADD CONSTRAINT "pull_requests_author_fkey"
  FOREIGN KEY ("author") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "organizations" DROP CONSTRAINT "organizations_owner_fkey";
ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_owner_fkey"
  FOREIGN KEY ("owner") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
