import 'dotenv/config';
import crypto from 'node:crypto';
import prisma from '../config/prisma.js';
import { assertDisposableTestDatabase } from '../config/testDatabaseGuard.js';

const id = () => crypto.randomBytes(12).toString('hex');
const ids = Object.fromEntries([
  'user', 'emailCaseVariant', 'org', 'repo', 'sameNameRepo', 'fork', 'pr', 'mergedPr', 'duplicatePr', 'issue', 'comment', 'reviewComment', 'reviewCommentReply',
  'collaborator', 'protection', 'release', 'tag', 'membership', 'team',
  'teamMembership', 'teamPermission', 'activity', 'notification'
].map((key) => [key, id()]));
const now = new Date();

let constraintCheckNumber = 0;
async function expectConstraintFailure(tx, operation, expectedCodes, description) {
  constraintCheckNumber += 1;
  const savepoint = `constraint_check_${constraintCheckNumber}`;
  await tx.$executeRawUnsafe(`SAVEPOINT ${savepoint}`);
  let caught;
  try {
    await operation();
  } catch (error) {
    caught = error;
  }

  if (!caught) {
    await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${savepoint}`);
    throw new Error(`Expected database constraint failure: ${description}`);
  }

  await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${savepoint}`);
  await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${savepoint}`);
  if (!expectedCodes.includes(caught.code)) {
    throw new Error(`${description}: expected ${expectedCodes.join(' or ')}, got ${caught.code || caught.message}`);
  }
}

async function main() {
  assertDisposableTestDatabase();

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.create({ data: {
        id: ids.user, userName: `pg_verify_${ids.user}`, name: 'Schema Verification',
        email: `${ids.user}@example.invalid`, password: 'not-a-real-password',
        repositories: [ids.repo], followedUsers: [], starRepo: [], createdAt: now, updatedAt: now
      } });
      // Mongo's unique email index was case-sensitive; auth lookup collation is
      // case-insensitive but must not reject pre-existing case-variant records.
      await tx.user.create({ data: {
        id: ids.emailCaseVariant, userName: `verify_case_${ids.emailCaseVariant}`,
        email: `${ids.user}@EXAMPLE.INVALID`, password: 'not-a-real-password',
        repositories: [], followedUsers: [], starRepo: [], createdAt: now, updatedAt: now
      } });
      await expectConstraintFailure(tx, () => tx.user.create({ data: {
        id: id(), userName: `verify_dup_${id()}`, email: `${ids.user}@example.invalid`,
        password: 'not-a-real-password', repositories: [], followedUsers: [], starRepo: [],
        createdAt: now, updatedAt: now
      } }), ['P2002'], 'exact duplicate emails must remain unique');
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
      // The old Mongo model allowed duplicate organization/name pairs.
      await tx.repository.create({ data: {
        id: ids.sameNameRepo, name: 'verification-repo', owner: ids.user, organization: ids.org,
        branches: ['main'], createdAt: now, updatedAt: now
      } });
      await tx.pullRequest.create({ data: {
        id: ids.pr, number: 1, repository: ids.repo, sourceRepository: ids.fork, author: ids.user,
        sourceBranch: 'feature/check', targetBranch: 'main', title: 'Schema verification PR',
        reviews: [{ _id: id(), reviewer: ids.user, state: 'approved', createdAt: now.toISOString() }],
        comments: [{ _id: id(), author: ids.user, content: 'verification' }],
        createdAt: now, updatedAt: now
      } });
      // Nullable merge references and the source-repository FK are exercised.
      await tx.pullRequest.create({ data: {
        id: ids.mergedPr, number: 2, repository: ids.repo, sourceRepository: ids.fork,
        author: ids.user, mergedBy: ids.user, mergedAt: now,
        sourceBranch: 'feature/merged', targetBranch: 'main', title: 'Merged schema verification PR',
        status: 'merged', createdAt: now, updatedAt: now
      } });
      await expectConstraintFailure(tx, () => tx.pullRequest.create({ data: {
        id: ids.duplicatePr, number: 3, repository: ids.repo, sourceRepository: ids.fork,
        author: ids.user, sourceBranch: 'feature/check', targetBranch: 'main',
        title: 'Duplicate open PR', status: 'open', createdAt: now, updatedAt: now
      } }), ['P2002'], 'only one open PR per repository/source/target tuple must be allowed');
      await tx.issue.create({ data: {
        id: ids.issue, title: 'Verification issue', description: 'Transient schema test',
        repository: ids.repo, author: ids.user, assignee: ids.user, createdAt: now, updatedAt: now
      } });
      await expectConstraintFailure(tx, () => tx.issue.create({ data: {
        id: id(), title: '', description: 'invalid title', repository: ids.repo, author: ids.user,
        createdAt: now, updatedAt: now
      } }), ['P2004', 'P2010', 'P2039'], 'issue title must preserve Mongoose required/non-empty validation');
      await expectConstraintFailure(tx, () => tx.issue.create({ data: {
        id: id(), title: 'invalid status', description: 'invalid enum', status: 'pending',
        repository: ids.repo, author: ids.user, createdAt: now, updatedAt: now
      } }), ['P2004', 'P2010', 'P2039'], 'issue status must preserve the existing enum');
      await tx.comment.create({ data: {
        id: ids.comment, content: 'verification comment', author: ids.user, issue: ids.issue,
        createdAt: now, updatedAt: now
      } });
      await tx.reviewComment.create({ data: {
        id: ids.reviewComment, pullRequest: ids.pr, repository: ids.repo, author: ids.user,
        commit: 'deadbeef', filePath: 'README.md', side: null, body: 'verification',
        createdAt: now, updatedAt: now
      } });
      await tx.reviewComment.create({ data: {
        id: ids.reviewCommentReply, pullRequest: ids.pr, repository: ids.repo, author: ids.user,
        commit: 'deadbeef', filePath: 'README.md', line: 2, side: 'RIGHT', body: 'reply',
        parentComment: ids.reviewComment, resolved: true, resolvedBy: ids.user, resolvedAt: now,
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
        tx.user.count({ where: { id: { in: [ids.user, ids.emailCaseVariant] } } }),
        tx.repository.count({ where: { id: { in: [ids.repo, ids.fork, ids.sameNameRepo] } } }),
        tx.pullRequest.count({ where: { id: { in: [ids.pr, ids.mergedPr] } } }),
        tx.activity.count({ where: { id: ids.activity } }),
        tx.notification.count({ where: { id: ids.notification } })
      ]);
      if (users !== 2 || repositories !== 3 || pullRequests !== 2 || activities !== 1 || notifications !== 1) {
        throw new Error('Transient schema verification records could not be read back.');
      }

      const sentinel = new Error('ROLLBACK_SCHEMA_VERIFICATION');
      sentinel.code = 'ROLLBACK_SCHEMA_VERIFICATION';
      throw sentinel;
    }, { maxWait: 10000, timeout: 30000 });
  } catch (error) {
    if (error.code !== 'ROLLBACK_SCHEMA_VERIFICATION') throw error;
  }

  const persisted = await prisma.user.count({ where: { id: { in: [ids.user, ids.emailCaseVariant] } } });
  if (persisted !== 0) throw new Error('Verification transaction was not rolled back.');
  console.log('PostgreSQL schema verification passed: all 17 model families, nullable relations, unique/check constraints and foreign-key paths accepted the expected results; transaction rolled back cleanly.');
}

main()
  .catch((error) => {
    console.error(`PostgreSQL verification failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
