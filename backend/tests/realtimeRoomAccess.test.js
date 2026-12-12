import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL ||= "postgresql://unused:unused@127.0.0.1:1/unused";
const { default: Repository } = await import("../models/repoModel.js");
const { default: PullRequest } = await import("../models/pullRequestModel.js");
const { default: Collaborator } = await import("../models/collaboratorModel.js");
const { default: OrganizationMembership } = await import("../models/organizationMembershipModel.js");
const { default: TeamMembership } = await import("../models/teamMembershipModel.js");
const { default: TeamRepoPermission } = await import("../models/teamRepoPermissionModel.js");
const { canAccessRepository, canAccessPullRequest, emitRepositoryEvent } = await import("../realtime/roomAccess.js");

const target = "a".repeat(24);
const source = "b".repeat(24);
const prId = "c".repeat(24);
const room = `repo:${target}`;

describe("realtime repository access", () => {
    let repos, pr, collaborators, admin, teamGrant;
    const query = (value) => Object.assign(Promise.resolve(value), { lean: async () => value });
    beforeEach(() => {
        repos = new Map([
            [target, { _id: target, owner: null, organization: "org", visibility: "private" }],
            [source, { _id: source, owner: "source-owner", visibility: "private" }]
        ]);
        pr = { repository: target, sourceRepository: source };
        collaborators = new Set();
        admin = true;
        teamGrant = true;
        mock.method(Repository, "findById", id => query(repos.get(id) || null));
        mock.method(PullRequest, "findById", id => query(id === prId ? pr : null));
        mock.method(OrganizationMembership, "findOne", filter => query(
            filter.user === "admin" && admin ? { role: "ADMIN" } : null
        ));
        mock.method(Collaborator, "findOne", filter => query(
            collaborators.has(`${filter.user}:${filter.repository}`) ? { role: "read_only" } : null
        ));
        mock.method(TeamMembership, "find", filter => query(
            filter.user === "team-user" && teamGrant ? [{ team: "team" }] : []
        ));
        mock.method(TeamRepoPermission, "find", filter => query(
            filter.repository === target && filter.team.$in.includes("team") ? [{ role: "developer" }] : []
        ));
    });
    afterEach(() => mock.restoreAll());

    it("uses REST read permissions for org admins, teams, collaborators and owners", async () => {
        collaborators.add(`collaborator:${target}`);
        for (const user of ["admin", "team-user", "collaborator"]) {
            assert.equal(await canAccessRepository(user, target), true);
        }
        assert.equal(await canAccessRepository("source-owner", source), true);
        assert.equal(await canAccessRepository("stranger", target), false);
        repos.get(target).visibility = "public";
        assert.equal(await canAccessRepository("stranger", target.toUpperCase()), true);
    });

    it("denies malformed, missing and failed lookups", async () => {
        for (const id of [null, {}, "invalid", "d".repeat(24)]) {
            assert.equal(await canAccessRepository("admin", id), false);
            assert.equal(await canAccessPullRequest("admin", id), false);
        }
        Repository.findById.mock.mockImplementation(() => { throw new Error("database unavailable"); });
        assert.equal(await canAccessRepository("admin", target), false);
    });

    it("requires read access to both repositories of a cross-repository PR", async () => {
        assert.equal(await canAccessPullRequest("admin", prId), false);
        collaborators.add(`admin:${source}`);
        assert.equal(await canAccessPullRequest("admin", prId), true);
        pr.sourceRepository = null;
        assert.equal(await canAccessPullRequest("team-user", prId), true);
        assert.equal(await canAccessPullRequest("stranger", prId), false);
    });

    const connection = userId => ({
        data: { userId },
        rooms: new Set([room, `pr:${prId}`]),
        events: [],
        async leave(value) { this.rooms.delete(value); },
        emit(event, payload) { this.events.push({ event, payload }); }
    });
    const transport = (...sockets) => ({
        in: value => ({ fetchSockets: async () => sockets.filter(socket => socket.rooms.has(value)) })
    });

    it("rechecks existing connections and evicts revoked readers before delivering another event", async () => {
        const socket = connection("team-user");
        const io = transport(socket);
        await emitRepositoryEvent(io, target, "ACTIVITY_CREATED", {});
        assert.equal(socket.events.length, 1);
        teamGrant = false;
        await emitRepositoryEvent(io, target, "ACTIVITY_CREATED", {});
        assert.equal(socket.events.length, 1);
        assert.equal(socket.rooms.has(room), false);
    });

    it("filters PR events even in a target repository room", async () => {
        const denied = connection("admin");
        const allowed = connection("team-user");
        collaborators.add(`team-user:${source}`);
        const io = transport(denied, allowed);
        await emitRepositoryEvent(io, target, "PR_COMMENT_CREATED", { pullRequestId: prId });
        assert.equal(denied.events.length, 0);
        assert.equal(denied.rooms.has(room), true);
        assert.equal(denied.rooms.has(`pr:${prId}`), false);
        assert.equal(allowed.events.length, 1);
        collaborators.clear();
        await emitRepositoryEvent(io, target, "ACTIVITY_CREATED", {}, prId);
        assert.equal(allowed.events.length, 1);
    });

    it("drops missing PRs, mismatched targets and lookup failures without broadcasting", async () => {
        const socket = connection("admin");
        const io = transport(socket);
        await emitRepositoryEvent(io, target, "PR_CREATED", { pullRequestId: "d".repeat(24) });
        pr.repository = source;
        await emitRepositoryEvent(io, target, "PR_CREATED", { pullRequestId: prId });
        assert.equal(socket.events.length, 0);
        Repository.findById.mock.mockImplementation(() => { throw new Error("database unavailable"); });
        await emitRepositoryEvent(io, target, "ACTIVITY_CREATED", {});
        assert.equal(socket.events.length, 0);
    });
});
