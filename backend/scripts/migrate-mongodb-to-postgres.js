import 'dotenv/config';
import mongoose from 'mongoose';
import { PrismaClient } from '@prisma/client';
import User from '../models/userModel.js';
import Repository from '../models/repoModel.js';
import PullRequest from '../models/pullRequestModel.js';
import Issue from '../models/issueModel.js';
import Comment from '../models/commentModel.js';
import ReviewComment from '../models/reviewCommentModel.js';
import Activity from '../models/activityModel.js';
import Notification from '../models/notificationModel.js';
import Collaborator from '../models/collaboratorModel.js';
import BranchProtection from '../models/branchProtectionModel.js';
import Release from '../models/releaseModel.js';
import Tag from '../models/tagModel.js';
import Organization from '../models/organizationModel.js';
import OrganizationMembership from '../models/organizationMembershipModel.js';
import Team from '../models/teamModel.js';
import TeamMembership from '../models/teamMembershipModel.js';
import TeamRepoPermission from '../models/teamRepoPermissionModel.js';

const prisma = new PrismaClient();
const BATCH_SIZE = Number.parseInt(process.env.MIGRATION_BATCH_SIZE || '100', 10);
const APPLY = process.argv.includes('--apply');

const models = {
  users: { source: User, target: 'user', fields: ['userName', 'name', 'bio', 'email', 'password', 'repositories', 'followedUsers', 'starRepo'] },
  organizations: { source: Organization, target: 'organization', fields: ['name', 'slug', 'description', 'avatar', 'visibility', 'owner'] },
  repositories: { source: Repository, target: 'repository', fields: ['name', 'description', 'visibility', 'owner', 'organization', 'upstreamRepository', 'stars', 'forks', 'branches', 'prCount'] },
  pull_requests: { source: PullRequest, target: 'pullRequest', fields: ['number', 'repository', 'sourceRepository', 'author', 'sourceBranch', 'targetBranch', 'title', 'description', 'status', 'reviews', 'comments', 'mergedAt', 'mergedBy', 'mergeSourceCommitId', 'mergeCommitId'] },
  issues: { source: Issue, target: 'issue', fields: ['title', 'description', 'status', 'repository', 'label', 'author', 'assignee'] },
  issue_comments: { source: Comment, target: 'comment', fields: ['content', 'author', 'issue'] },
  review_comments: { source: ReviewComment, target: 'reviewComment', fields: ['pullRequest', 'repository', 'author', 'commit', 'filePath', 'line', 'side', 'body', 'parentComment', 'review', 'resolved', 'resolvedBy', 'resolvedAt', 'outdated'] },
  collaborators: { source: Collaborator, target: 'collaborator', fields: ['repository', 'user', 'role', 'invitedBy'] },
  branch_protections: { source: BranchProtection, target: 'branchProtection', fields: ['repository', 'branch', 'enabled', 'requiredApprovals', 'dismissStaleReviews'] },
  releases: { source: Release, target: 'release', fields: ['repository', 'tagName', 'title', 'description', 'author', 'status', 'publishedAt'] },
  tags: { source: Tag, target: 'tag', fields: ['repository', 'name', 'commitId', 'creator'] },
  organization_memberships: { source: OrganizationMembership, target: 'organizationMembership', fields: ['organization', 'user', 'role'] },
  teams: { source: Team, target: 'team', fields: ['name', 'organization', 'description', 'createdBy'] },
  team_memberships: { source: TeamMembership, target: 'teamMembership', fields: ['team', 'user', 'role'] },
  team_repo_permissions: { source: TeamRepoPermission, target: 'teamRepoPermission', fields: ['repository', 'team', 'role'] },
  activities: { source: Activity, target: 'activity', fields: ['actor', 'type', 'repository', 'issue', 'pullRequest', 'tag', 'release', 'commitId', 'metadata'] },
  notifications: { source: Notification, target: 'notification', fields: ['recipient', 'actor', 'type', 'repository', 'issue', 'pullRequest', 'comment', 'release', 'read', 'message'] },
};

function isObjectId(value) {
  return value && typeof value === 'object' && typeof value.toHexString === 'function';
}

function jsonSafe(value) {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value;
  if (isObjectId(value)) return value.toHexString();
  if (Buffer.isBuffer(value)) return value.toString('base64');
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (typeof value === 'object') {
    if (typeof value.toString === 'function' && value._bsontype && value._bsontype !== 'ObjectId') {
      return value.toString();
    }
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, jsonSafe(child)]));
  }
  return value;
}

function idString(value, fieldName = '_id') {
  if (isObjectId(value)) return value.toHexString();
  if (typeof value === 'string' && value.length === 24) return value;
  throw new Error(`Invalid or missing ${fieldName}; expected a Mongo ObjectId or 24-character string`);
}

function mapDocument(document, fields, { defer = [] } = {}) {
  const id = idString(document._id);
  const data = { id };
  for (const field of fields) {
    if (defer.includes(field)) {
      data[field] = null;
    } else if (document[field] !== undefined) {
      data[field] = jsonSafe(document[field]);
    }
  }
  const createdAt = document.createdAt instanceof Date ? document.createdAt : new Date();
  const updatedAt = document.updatedAt instanceof Date ? document.updatedAt : createdAt;
  data.createdAt = createdAt;
  data.updatedAt = updatedAt;
  return data;
}

async function countRows(delegate) {
  return delegate.count();
}

async function verifyIds(delegate, ids, tableName) {
  const found = await delegate.findMany({ where: { id: { in: ids } }, select: { id: true } });
  const foundIds = new Set(found.map((row) => row.id));
  const missing = ids.filter((id) => !foundIds.has(id));
  if (missing.length) {
    throw new Error(`${tableName}: ${missing.length} source IDs were not inserted; first missing ID ${missing[0]}`);
  }
}

async function importCollection(tableName, definition, { deferFields = [] } = {}) {
  const delegate = prisma[definition.target];
  let scanned = 0;
  let batches = 0;
  let batch = [];
  const flush = async () => {
    if (!batch.length) return;
    const mapped = batch.map((document) => mapDocument(document, definition.fields, { defer: deferFields }));
    await delegate.createMany({ data: mapped, skipDuplicates: true });
    await verifyIds(delegate, mapped.map((item) => item.id), tableName);
    scanned += mapped.length;
    batches += 1;
    batch = [];
  };

  const cursor = definition.source.collection.find({});
  for await (const document of cursor) {
    batch.push(document);
    if (batch.length >= BATCH_SIZE) await flush();
  }
  await flush();
  return { sourceDocuments: scanned, batches, targetRowsAfterImport: await countRows(delegate) };
}

async function restoreDeferredRelations(tableName, definition, fieldName) {
  let updated = 0;
  const cursor = definition.source.collection.find({ [fieldName]: { $ne: null, $exists: true } });
  for await (const document of cursor) {
    const id = idString(document._id);
    const value = idString(document[fieldName], fieldName);
    await prisma[definition.target].update({ where: { id }, data: { [fieldName]: value } });
    updated += 1;
  }
  return { tableName, relation: fieldName, restored: updated };
}

async function main() {
  const sourceUri = process.env.MONGO_SOURCE_URI;
  if (!sourceUri) {
    throw new Error('Set MONGO_SOURCE_URI to the source MongoDB connection string. It is read only and must not be committed.');
  }
  if (!process.env.DATABASE_URL || !process.env.DATABASE_URL_UNPOOLED) {
    throw new Error('Set DATABASE_URL (pooled) and DATABASE_URL_UNPOOLED (direct) for the Neon target.');
  }
  if (!APPLY) {
    console.log('DRY RUN: no rows will be written. Pass --apply only after writes to the source app are frozen and the target schema is deployed.');
  }

  await mongoose.connect(sourceUri, { readPreference: 'primary' });
  console.log(`MongoDB source connected. Batch size: ${BATCH_SIZE}. Mode: ${APPLY ? 'APPLY' : 'DRY RUN'}.`);

  const sourceCounts = {};
  for (const [table, definition] of Object.entries(models)) {
    sourceCounts[table] = await definition.source.collection.countDocuments({});
  }
  console.log('Source document counts:', JSON.stringify(sourceCounts));

  if (!APPLY) return;

  // Parents before children. Self-references are filled in a second pass.
  const order = [
    'users', 'organizations', 'repositories', 'pull_requests', 'issues',
    'issue_comments', 'review_comments', 'collaborators', 'branch_protections',
    'releases', 'tags', 'organization_memberships', 'teams', 'team_memberships',
    'team_repo_permissions', 'activities', 'notifications',
  ];
  const results = {};
  for (const table of order) {
    const deferred = table === 'repositories' ? ['upstreamRepository'] : table === 'review_comments' ? ['parentComment'] : [];
    results[table] = await importCollection(table, models[table], { deferFields: deferred });
    console.log(`${table}: ${results[table].sourceDocuments} documents processed.`);
  }

  const restored = [];
  restored.push(await restoreDeferredRelations('repositories', models.repositories, 'upstreamRepository'));
  restored.push(await restoreDeferredRelations('review_comments', models.review_comments, 'parentComment'));

  const discrepancies = [];
  for (const [table, definition] of Object.entries(models)) {
    const targetCount = await countRows(prisma[definition.target]);
    const sourceCount = sourceCounts[table];
    if (targetCount < sourceCount) discrepancies.push({ table, sourceCount, targetCount });
  }
  if (discrepancies.length) {
    throw new Error(`Row-count verification failed: ${JSON.stringify(discrepancies)}`);
  }

  console.log('Migration completed. Processed rows:', JSON.stringify(results));
  console.log('Restored self-relations:', JSON.stringify(restored));
  console.log('Target count verification passed for all 17 collections.');
}

main()
  .catch((error) => {
    console.error(`MongoDB to PostgreSQL migration failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([mongoose.disconnect(), prisma.$disconnect()]);
  });
