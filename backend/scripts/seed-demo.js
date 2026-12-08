import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD;

const userSpecs = [
  { userName: "sanjeevkumar", email: "sanjeev@example.com", name: "Sanjeev Kumar", bio: "Owner account for the Branchline demo workspace." },
  { userName: "alexmorgan", email: "alex@example.com", name: "Alex Morgan", bio: "Full-stack engineer. Demo collaborator." },
  { userName: "priyasharma", email: "priya@example.com", name: "Priya Sharma", bio: "Frontend developer. Demo collaborator." },
  { userName: "danielchen", email: "daniel@example.com", name: "Daniel Chen", bio: "Backend engineer. Demo collaborator." },
  { userName: "emmawilson", email: "emma@example.com", name: "Emma Wilson", bio: "Platform engineer. Demo collaborator." }
];

const repoSpecs = [
  { key: "commithub", name: "CommitHub", owner: "sanjeevkumar", description: "Git-style collaboration platform with repositories, issues, pull requests and reviews.", branches: ["main", "development"], stars: 32, forks: 9 },
  { key: "frontend", name: "commithub-frontend", owner: "sanjeevkumar", description: "Frontend application for Branchline and CommitHub.", branches: ["main", "feature/ui-refresh"], stars: 18, forks: 4 },
  { key: "aevor", name: "aevor", owner: "sanjeevkumar", description: "High-performance API gateway written in Go.", branches: ["main"], stars: 12, forks: 2 },
  { key: "task", name: "task-manager", owner: "alexmorgan", description: "Task management API with projects and team collaboration.", branches: ["main", "development"], stars: 12, forks: 3 },
  { key: "ml", name: "ml-playground", owner: "priyasharma", description: "Machine learning experiments and model evaluation.", branches: ["main", "experiments"], stars: 15, forks: 5 },
  { key: "chat", name: "chat-server", owner: "danielchen", description: "Real-time chat server with rooms and presence.", branches: ["main", "feature/typing"], stars: 21, forks: 6 },
  { key: "commerce", name: "ecommerce-api", owner: "emmawilson", description: "E-commerce API for products, carts and orders.", branches: ["main", "dev"], stars: 10, forks: 3 }
];

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  if (!DEMO_PASSWORD) throw new Error("DEMO_SEED_PASSWORD is required when demo seeding is enabled.");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  console.log("Starting idempotent demo seed against Neon...");
  const result = await prisma.$transaction(async (tx) => {
    const users = {};
    for (const spec of userSpecs) {
      const existingByName = await tx.user.findUnique({ where: { userName: spec.userName } });
      const existingByEmail = await tx.user.findUnique({ where: { email: spec.email } });
      if (existingByName && existingByEmail && existingByName.id !== existingByEmail.id) {
        throw new Error("Demo identity collision for " + spec.email + "; no records were changed.");
      }
      const existing = existingByName || existingByEmail;
      const updateData = { name: spec.name, bio: spec.bio };
      if (process.env.DEMO_SEED_RESET_PASSWORD === "true") updateData.password = passwordHash;
      users[spec.userName] = existing
        ? await tx.user.update({ where: { id: existing.id }, data: updateData })
        : await tx.user.create({ data: { ...spec, password: passwordHash } });
    }

    const org = await tx.organization.upsert({
      where: { slug: "branchline-labs" },
      update: { name: "Branchline Labs", description: "Demo organization for exploring collaboration features." },
      create: { name: "Branchline Labs", slug: "branchline-labs", description: "Demo organization for exploring collaboration features.", owner: users.sanjeevkumar.id }
    });
    await tx.organizationMembership.upsert({
      where: { organization_user: { organization: org.id, user: users.sanjeevkumar.id } },
      update: { role: "OWNER" },
      create: { organization: org.id, user: users.sanjeevkumar.id, role: "OWNER" }
    });
    for (const userKey of ["alexmorgan", "priyasharma", "danielchen", "emmawilson"]) {
      await tx.organizationMembership.upsert({
        where: { organization_user: { organization: org.id, user: users[userKey].id } },
        update: { role: "MEMBER" },
        create: { organization: org.id, user: users[userKey].id, role: "MEMBER" }
      });
    }

    const repos = {};
    for (const spec of repoSpecs) {
      const owner = users[spec.owner];
      const existing = await tx.repository.findFirst({ where: { name: spec.name, owner: owner.id } });
      repos[spec.key] = existing
        ? await tx.repository.update({ where: { id: existing.id }, data: { description: spec.description, branches: spec.branches } })
        : await tx.repository.create({
            data: {
              name: spec.name,
              description: spec.description,
              visibility: spec.key === "frontend" ? "private" : "public",
              owner: owner.id,
              organization: spec.key === "commithub" || spec.key === "frontend" ? org.id : null,
              branches: spec.branches,
              stars: spec.stars,
              forks: spec.forks
            }
          });
      const refreshed = await tx.user.findUnique({ where: { id: owner.id } });
      if (!refreshed.repositories.includes(repos[spec.key].id)) {
        await tx.user.update({ where: { id: owner.id }, data: { repositories: [...refreshed.repositories, repos[spec.key].id] } });
      }
    }

    const issueSpecs = [
      { key: "health", repo: "commithub", author: "priyasharma", assignee: "sanjeevkumar", title: "Add database readiness indicator", description: "Expose database connectivity in the health panel.", status: "open", label: "enhancement" },
      { key: "cors", repo: "commithub", author: "alexmorgan", assignee: "sanjeevkumar", title: "Document production CORS configuration", description: "Document allowed frontend origins and local development setup.", status: "open", label: "documentation" },
      { key: "pagination", repo: "task", author: "alexmorgan", assignee: "emmawilson", title: "Add cursor pagination", description: "Avoid loading every task for large projects.", status: "open", label: "enhancement" },
      { key: "metrics", repo: "ml", author: "priyasharma", assignee: "danielchen", title: "Track model evaluation metrics", description: "Persist precision, recall and F1 scores for experiments.", status: "open", label: "enhancement" },
      { key: "reconnect", repo: "chat", author: "danielchen", assignee: "emmawilson", title: "Handle reconnect backoff", description: "Use bounded exponential backoff for dropped connections.", status: "closed", label: "bug" },
      { key: "checkout", repo: "commerce", author: "emmawilson", assignee: "alexmorgan", title: "Validate checkout totals", description: "Recalculate totals server-side before creating an order.", status: "open", label: "bug" }
    ];
    const issues = {};
    for (const spec of issueSpecs) {
      const repo = repos[spec.repo];
      const existing = await tx.issue.findFirst({ where: { repository: repo.id, title: spec.title } });
      issues[spec.key] = existing || await tx.issue.create({
        data: {
          repository: repo.id,
          title: spec.title,
          description: spec.description,
          status: spec.status,
          label: spec.label,
          author: users[spec.author].id,
          assignee: users[spec.assignee].id
        }
      });
    }

    const commentSpecs = [
      { issue: "health", author: "sanjeevkumar", content: "The readiness route now checks the PostgreSQL connection before returning ready." },
      { issue: "health", author: "priyasharma", content: "I'll add the UI state for degraded service responses." },
      { issue: "cors", author: "alexmorgan", content: "The deployed Pages origin should be listed explicitly." },
      { issue: "pagination", author: "emmawilson", content: "Cursor pagination will keep response sizes predictable." },
      { issue: "checkout", author: "alexmorgan", content: "We should add a regression test for tampered totals." }
    ];
    const comments = {};
    for (const spec of commentSpecs) {
      const issue = issues[spec.issue];
      let comment = await tx.comment.findFirst({ where: { issue: issue.id, author: users[spec.author].id, content: spec.content } });
      if (!comment) comment = await tx.comment.create({ data: { issue: issue.id, author: users[spec.author].id, content: spec.content } });
      comments[spec.issue + spec.author] = comment;
    }

    const prSpecs = [
      { key: "ready", repo: "commithub", author: "sanjeevkumar", number: 1, title: "Add PostgreSQL readiness checks", description: "Check the live database connection before reporting readiness.", sourceBranch: "feature/health", targetBranch: "main", status: "merged", mergedBy: "sanjeevkumar" },
      { key: "docs", repo: "commithub", author: "alexmorgan", number: 2, title: "Document deployment configuration", description: "Add production deployment and environment configuration notes.", sourceBranch: "docs/deployment", targetBranch: "main", status: "open" },
      { key: "cursor", repo: "task", author: "emmawilson", number: 1, title: "Implement cursor pagination", description: "Add stable cursor pagination to task listing.", sourceBranch: "feature/cursor-pagination", targetBranch: "main", status: "open" },
      { key: "reconnect", repo: "chat", author: "danielchen", number: 1, title: "Improve reconnect behavior", description: "Add bounded reconnect retries and tests.", sourceBranch: "fix/reconnect", targetBranch: "main", status: "closed" }
    ];
    const prs = {};
    for (const spec of prSpecs) {
      const repo = repos[spec.repo];
      const existing = await tx.pullRequest.findFirst({ where: { repository: repo.id, number: spec.number } });
      prs[spec.key] = existing || await tx.pullRequest.create({
        data: {
          repository: repo.id,
          number: spec.number,
          author: users[spec.author].id,
          sourceBranch: spec.sourceBranch,
          targetBranch: spec.targetBranch,
          title: spec.title,
          description: spec.description,
          status: spec.status,
          mergedAt: spec.status === "merged" ? new Date() : null,
          mergedBy: spec.mergedBy ? users[spec.mergedBy].id : null
        }
      });
    }

    const reviewSpecs = [
      { pr: "docs", repo: "commithub", author: "priyasharma", filePath: "README.md", line: 12, body: "Please include the required environment variables and the health endpoint." },
      { pr: "cursor", repo: "task", author: "alexmorgan", filePath: "src/tasks.js", line: 44, body: "Please verify that the cursor is scoped to the current project." }
    ];
    for (const spec of reviewSpecs) {
      const pr = prs[spec.pr];
      const repo = repos[spec.repo];
      const existing = await tx.reviewComment.findFirst({ where: { pullRequest: pr.id, author: users[spec.author].id, filePath: spec.filePath, body: spec.body } });
      if (!existing) await tx.reviewComment.create({
        data: { pullRequest: pr.id, repository: repo.id, author: users[spec.author].id, commit: "demo-seed-commit", filePath: spec.filePath, line: spec.line, body: spec.body }
      });
    }

    const collaboratorSpecs = [
      { repo: "commithub", user: "alexmorgan", role: "maintainer" },
      { repo: "commithub", user: "priyasharma", role: "developer" },
      { repo: "commithub", user: "danielchen", role: "reporter" },
      { repo: "frontend", user: "emmawilson", role: "developer" }
    ];
    for (const spec of collaboratorSpecs) {
      const repo = repos[spec.repo];
      await tx.collaborator.upsert({
        where: { repository_user: { repository: repo.id, user: users[spec.user].id } },
        update: { role: spec.role },
        create: { repository: repo.id, user: users[spec.user].id, role: spec.role, invitedBy: users.sanjeevkumar.id }
      });
    }

    for (const key of ["commithub", "frontend", "task"]) {
      await tx.branchProtection.upsert({
        where: { repository_branch: { repository: repos[key].id, branch: "main" } },
        update: { enabled: true, requiredApprovals: 1, dismissStaleReviews: true },
        create: { repository: repos[key].id, branch: "main", enabled: true, requiredApprovals: 1, dismissStaleReviews: true }
      });
    }

    const teamSpecs = [
      { key: "core", name: "Core Maintainers", description: "Maintains platform services." },
      { key: "web", name: "Web Experience", description: "Builds the frontend experience." }
    ];
    const teams = {};
    for (const spec of teamSpecs) {
      const existing = await tx.team.findFirst({ where: { organization: org.id, name: spec.name } });
      teams[spec.key] = existing || await tx.team.create({ data: { organization: org.id, name: spec.name, description: spec.description, createdBy: users.sanjeevkumar.id } });
    }
    const teamMemberships = [
      ["core", "sanjeevkumar", "maintainer"], ["core", "danielchen", "member"],
      ["web", "sanjeevkumar", "maintainer"], ["web", "priyasharma", "member"], ["web", "emmawilson", "member"]
    ];
    for (const [teamKey, userKey, role] of teamMemberships) {
      await tx.teamMembership.upsert({
        where: { team_user: { team: teams[teamKey].id, user: users[userKey].id } },
        update: { role },
        create: { team: teams[teamKey].id, user: users[userKey].id, role }
      });
    }
    await tx.teamRepoPermission.upsert({
      where: { repository_team: { repository: repos.frontend.id, team: teams.web.id } },
      update: { role: "developer" },
      create: { repository: repos.frontend.id, team: teams.web.id, role: "developer" }
    });

    const release = await tx.release.findFirst({ where: { repository: repos.commithub.id, tagName: "v1.0.0" } }) ||
      await tx.release.create({
        data: { repository: repos.commithub.id, tagName: "v1.0.0", title: "Branchline Demo 1.0.0", description: "Initial demo release.", author: users.sanjeevkumar.id, status: "published", publishedAt: new Date() }
      });
    await tx.tag.upsert({
      where: { repository_name: { repository: repos.commithub.id, name: "v1.0.0" } },
      update: { commitId: "demo-seed-commit-v1", creator: users.sanjeevkumar.id },
      create: { repository: repos.commithub.id, name: "v1.0.0", commitId: "demo-seed-commit-v1", creator: users.sanjeevkumar.id }
    });

    const activitySpecs = [
      { actor: "sanjeevkumar", type: "REPOSITORY_CREATED", repo: "commithub" },
      { actor: "priyasharma", type: "ISSUE_CREATED", repo: "commithub", issue: "health" },
      { actor: "sanjeevkumar", type: "PR_MERGED", repo: "commithub", pr: "ready" },
      { actor: "alexmorgan", type: "ISSUE_CREATED", repo: "commithub", issue: "cors" }
    ];
    for (const spec of activitySpecs) {
      const repo = repos[spec.repo];
      const where = { actor: users[spec.actor].id, type: spec.type, repository: repo.id, issue: spec.issue ? issues[spec.issue].id : null, pullRequest: spec.pr ? prs[spec.pr].id : null };
      const existing = await tx.activity.findFirst({ where });
      if (!existing) await tx.activity.create({ data: { ...where, metadata: { source: "demo-seed" } } });
    }

    const notificationSpecs = [
      { recipient: "sanjeevkumar", actor: "priyasharma", type: "ISSUE_CREATED", repo: "commithub", issue: "health", message: "opened an issue in your repository: Add database readiness indicator" },
      { recipient: "sanjeevkumar", actor: "alexmorgan", type: "ISSUE_CREATED", repo: "commithub", issue: "cors", message: "opened an issue in your repository: Document production CORS configuration" },
      { recipient: "alexmorgan", actor: "sanjeevkumar", type: "PR_MERGED", repo: "commithub", pr: "ready", message: "merged a pull request in CommitHub" }
    ];
    for (const spec of notificationSpecs) {
      const data = {
        recipient: users[spec.recipient].id,
        actor: users[spec.actor].id,
        type: spec.type,
        repository: repos[spec.repo].id,
        issue: spec.issue ? issues[spec.issue].id : null,
        pullRequest: spec.pr ? prs[spec.pr].id : null,
        message: spec.message
      };
      const existing = await tx.notification.findFirst({ where: data });
      if (!existing) await tx.notification.create({ data });
    }

    for (const [userKey, followedKey] of [["sanjeevkumar", "alexmorgan"], ["alexmorgan", "sanjeevkumar"], ["priyasharma", "sanjeevkumar"]]) {
      const user = users[userKey];
      const followed = users[followedKey];
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (!current.followedUsers.includes(followed.id)) {
        await tx.user.update({ where: { id: user.id }, data: { followedUsers: [...current.followedUsers, followed.id] } });
      }
    }

    return {
      users: await tx.user.count(),
      repositories: await tx.repository.count(),
      issues: await tx.issue.count(),
      issueComments: await tx.comment.count(),
      pullRequests: await tx.pullRequest.count(),
      reviewComments: await tx.reviewComment.count(),
      collaborators: await tx.collaborator.count(),
      branchProtections: await tx.branchProtection.count(),
      organizations: await tx.organization.count(),
      organizationMemberships: await tx.organizationMembership.count(),
      teams: await tx.team.count(),
      teamMemberships: await tx.teamMembership.count(),
      teamRepoPermissions: await tx.teamRepoPermission.count(),
      releases: await tx.release.count(),
      tags: await tx.tag.count(),
      activities: await tx.activity.count(),
      notifications: await tx.notification.count()
    };
  }, { maxWait: 60000, timeout: 120000 });

  console.log("DEMO_SEED_RESULT=" + JSON.stringify(result));
  console.log("DEMO_LOGIN_EMAIL=sanjeev@example.com");
}

main()
  .catch((error) => {
    console.error("Demo seed failed; transaction rolled back:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
