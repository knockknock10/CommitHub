import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

// Stub only database reads; exercise the real role and permission resolution.
process.env.DATABASE_URL ||= "postgresql://unused:unused@127.0.0.1:1/unused";
const { default: Repository } = await import("../models/repoModel.js");
const { default: Collaborator } = await import("../models/collaboratorModel.js");
const { default: OrganizationMembership } = await import("../models/organizationMembershipModel.js");
const { default: TeamMembership } = await import("../models/teamMembershipModel.js");
const { default: TeamRepoPermission } = await import("../models/teamRepoPermissionModel.js");
const { getUserRepositoryRole, userHasPermission, PERMISSIONS } = await import("../services/permissionService.js");

describe("repository role precedence", () => {
    let repository, collaborator, organizationMembership, grants;
    const query = (value) => ({ lean: async () => value });

    beforeEach(() => {
        repository = { owner: "another-user" };
        collaborator = null;
        organizationMembership = null;
        grants = [];
        mock.method(Repository, "findById", () => query(repository));
        mock.method(Collaborator, "findOne", () => query(collaborator));
        mock.method(OrganizationMembership, "findOne", () => query(organizationMembership));
        mock.method(TeamMembership, "find", () => query(
            grants.map((_, index) => ({ team: `team-${index}` }))
        ));
        mock.method(TeamRepoPermission, "find", ({ repository, team }) => query(
            grants.map((role, index) => ({ repository: "repo", team: `team-${index}`, role }))
                .filter((grant) => grant.repository === repository && team.$in.includes(grant.team))
        ));
    });

    afterEach(() => mock.restoreAll());

    for (const roles of [["reporter", "developer"], ["developer", "reporter"]]) {
        it(`resolves ${roles.join(" then ")} to developer regardless of query order`, async () => {
            grants = roles;
            assert.equal(await getUserRepositoryRole("user", "repo"), "developer");
            assert.equal(await userHasPermission("user", "repo", PERMISSIONS.PUSH), true);
            assert.equal(await userHasPermission("user", "repo", PERMISSIONS.DELETE), false);
        });
    }

    it("keeps the strongest grant across more than two teams", async () => {
        grants = ["read_only", "reporter", "maintainer", "developer"];
        assert.equal(await getUserRepositoryRole("user", "repo"), "maintainer");
    });

    it("handles a single grant and no grant", async () => {
        grants = ["read_only"];
        assert.equal(await getUserRepositoryRole("user", "repo"), "read_only");
        grants = [];
        assert.equal(await getUserRepositoryRole("user", "repo"), null);
    });

    it("preserves direct repository ownership", async () => {
        repository.owner = "user";
        grants = ["read_only"];
        assert.equal(await getUserRepositoryRole("user", "repo"), "owner");
    });

    it("preserves organization administrator access without a personal owner", async () => {
        repository = { owner: null, organization: "organization" };
        organizationMembership = { role: "ADMIN" };
        grants = ["read_only"];
        assert.equal(await getUserRepositoryRole("user", "repo"), "owner");
    });

    it("preserves existing direct collaborator precedence over team grants", async () => {
        collaborator = { role: "reporter" };
        grants = ["maintainer"];
        assert.equal(await getUserRepositoryRole("user", "repo"), "reporter");
    });
});
