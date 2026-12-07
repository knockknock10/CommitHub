import 'dotenv/config';
import crypto from 'node:crypto';
import prisma from '../config/prisma.js';

const id = () => crypto.randomBytes(12).toString('hex');
const ids = Object.fromEntries([
  'user', 'org', 'repo', 'fork', 'pr', 'issue', 'comment', 'reviewComment',
  'collaborator', 'protection', 'release', 'tag', 'membership', 'team',
  'teamMembership', 'teamPermission', 'activity', 'notification'
].map((key) => [key, id()]));
const now = new Date();

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.create({ data: {
        id: ids.user, userName: `pg_verify_${ids.user}`, name: 'Schema Verification',
        email: `${ids.user}@example.invalid`, password: 'not-a-real-password',
        repositories: [ids.repo], followedUsers: [], starRepo: [], createdAt: now, updatedAt: now
      } });
      await tx.organization.create({ data: {
        id: ids.org, name: 'Verification Org', slug: `verify-${ids.org}`, owner: ids.user,
        createdAt: now, updatedAt: now
      } });
      await tx.repository.create({ data: {
        id: ids.repo, name: 'verification-repo', owner: ids.user, organization: ids.org,
        branches: ['main'], createdAt: now, updatedAt: now
      } });
      await tx.repository.create({ data: {
        id: ids.fork, name: 'verification-fork', owner: ids.user, upstreamRepository: ids.repo,
        branches: ['main'], createdAt: now, updatedAt: now
      } });
      await tx.pullRequest.create({ data: {
        id: ids.pr, number: 1, repository: ids.repo, author: ids.user,
        sourceBranch: 'feature/check', targetBranch: 'main', title: 'Schema verification PR',
        reviews: [{ _id: id(), reviewer: ids.user, state: 'approved', createdAt: now.toISOString() }],
        comments: [{ _id: id(), author: ids.user, content: 'verification' }],
        createdAt: now, updatedAt: now
      } });
      await tx.issue.create({ data: {
        id: ids.issue, title: 'Verification issue', description: 'Transient schema test',
        repository: ids.repo, author: ids.user, createdAt: now, updatedAt: now
      } });
      await tx.comment.create({ data: {
        id: ids.comment, content: 'verification comment', author: ids.user, issue: ids.issue,
        createdAt: now, updatedAt: now
      } });
      await tx.reviewComment.create({ data: {
        id: ids.reviewComment, pullRequest: ids.pr, repository: ids.repo, author: ids.user,
        commit: 'deadbeef', filePath: 'README.md', side: null, body: 'verification',
        createdAt: now, updatedAt: now
      } });
      await tx.collaborator.create({ data: {
        id: ids.collaborator, repository: ids.repo, user: ids.user, role: 'maintainer',
        invitedBy: ids.user, createdAt: now, updatedAt: now
      } });
      await tx.branchProtection.create({ data: {
        id: ids.protection, repository: ids.repo, branch: 'main', requiredApprovals: 1,
        createdAt: now, updatedAt: now
      } });
      await tx.release.create({ data: {
        id: ids.release, repository: ids.repo, tagName: 'v0.0.0-verify', title: 'Verification',
        author: ids.user, status: 'draft', createdAt: now, updatedAt: now
      } });
      await tx.tag.create({ data: {
        id: ids.tag, repository: ids.repo, name: 'verify-tag', commitId: 'deadbeef',
        creator: ids.user, createdAt: now, updatedAt: now
      } });
      await tx.organizationMembership.create({ data: {
        id: ids.membership, organization: ids.org, user: ids.user, role: 'OWNER',
        createdAt: now, updatedAt: now
      } });
      await tx.team.create({ data: {
        id: ids.team, name: 'verification-team', organization: ids.org,
        createdBy: ids.user, createdAt: now, updatedAt: now
      } });
      await tx.teamMembership.create({ data: {
        id: ids.teamMembership, team: ids.team, user: ids.user, role: 'maintainer',
        createdAt: now, updatedAt: now
      } });
      await tx.teamRepoPermission.create({ data: {
        id: ids.teamPermission, repository: ids.repo, team: ids.team, role: 'developer',
        createdAt: now, updatedAt: now
      } });
      await tx.activity.create({ data: {
        id: ids.activity, actor: ids.user, type: 'REPOSITORY_CREATED', repository: ids.repo,
        issue: ids.issue, pullRequest: ids.pr, tag: ids.tag, release: ids.release,
        metadata: { verification: true }, createdAt: now, updatedAt: now
      } });
      await tx.notification.create({ data: {
        id: ids.notification, recipient: ids.user, actor: ids.user, type: 'PR_CREATED',
        repository: ids.repo, issue: ids.issue, pullRequest: ids.pr, comment: ids.comment,
        release: ids.release, message: 'Verification notification', createdAt: now, updatedAt: now
      } });

      const [users, repositories, pullRequests, activities, notifications] = await Promise.all([
        tx.user.count({ where: { id: ids.user } }),
        tx.repository.count({ where: { id: { in: [ids.repo, ids.fork] } } }),
        tx.pullRequest.count({ where: { id: ids.pr } }),
        tx.activity.count({ where: { id: ids.activity } }),
        tx.notification.count({ where: { id: ids.notification } })
      ]);
      if (users !== 1 || repositories !== 2 || pullRequests !== 1 || activities !== 1 || notifications !== 1) {
        throw new Error('Transient schema verification records could not be read back.');
      }

      const sentinel = new Error('ROLLBACK_SCHEMA_VERIFICATION');
      sentinel.code = 'ROLLBACK_SCHEMA_VERIFICATION';
      throw sentinel;
    }, { maxWait: 10000, timeout: 30000 });
  } catch (error) {
    if (error.code !== 'ROLLBACK_SCHEMA_VERIFICATION') throw error;
  }

  const persisted = await prisma.user.count({ where: { id: ids.user } });
  if (persisted !== 0) throw new Error('Verification transaction was not rolled back.');
  console.log('PostgreSQL schema verification passed: all 17 model families and their relations accepted test records; transaction rolled back cleanly.');
}

main()
  .catch((error) => {
    console.error(`PostgreSQL verification failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
