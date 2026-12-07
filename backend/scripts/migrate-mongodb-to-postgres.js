import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { PrismaClient } from '../generated/prisma/client.ts';
import { PrismaPg } from '@prisma/adapter-pg';
const targetDatabaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const prismaAdapter = new PrismaPg({ connectionString: targetDatabaseUrl, max: 3, connectionTimeoutMillis: 10000 });
const prisma = new PrismaClient({ adapter: prismaAdapter });
const rawBatchSize = process.env.MIGRATION_BATCH_SIZE || '100';
if (!/^[1-9][0-9]*$/.test(rawBatchSize)) {
  throw new Error('MIGRATION_BATCH_SIZE must be a positive integer between 1 and 10000.');
}
const BATCH_SIZE = Number(rawBatchSize);
if (!Number.isSafeInteger(BATCH_SIZE) || BATCH_SIZE > 10000) {
  throw new Error('MIGRATION_BATCH_SIZE must be a positive integer between 1 and 10000.');
}
let mongoDb;
let mongoClient;
const sourceCollection = (definition) => mongoDb.collection(definition.sourceCollection);
const APPLY = process.argv.includes('--apply');

const models = {
  users: { sourceCollection: 'users', target: 'user', fields: ['userName', 'name', 'bio', 'email', 'password', 'repositories', 'followedUsers', 'starRepo'] },
  organizations: { sourceCollection: 'organizations', target: 'organization', fields: ['name', 'slug', 'description', 'avatar', 'visibility', 'owner'] },
  repositories: { sourceCollection: 'repositories', target: 'repository', fields: ['name', 'description', 'visibility', 'owner', 'organization', 'upstreamRepository', 'stars', 'forks', 'branches', 'prCount'] },
  pull_requests: { sourceCollection: 'pullrequests', target: 'pullRequest', fields: ['number', 'repository', 'sourceRepository', 'author', 'sourceBranch', 'targetBranch', 'title', 'description', 'status', 'reviews', 'comments', 'mergedAt', 'mergedBy', 'mergeSourceCommitId', 'mergeCommitId'] },
  issues: { sourceCollection: 'issues', target: 'issue', fields: ['title', 'description', 'status', 'repository', 'label', 'author', 'assignee'] },
  issue_comments: { sourceCollection: 'comments', target: 'comment', fields: ['content', 'author', 'issue'] },
  review_comments: { sourceCollection: 'reviewcomments', target: 'reviewComment', fields: ['pullRequest', 'repository', 'author', 'commit', 'filePath', 'line', 'side', 'body', 'parentComment', 'review', 'resolved', 'resolvedBy', 'resolvedAt', 'outdated'] },
  collaborators: { sourceCollection: 'collaborators', target: 'collaborator', fields: ['repository', 'user', 'role', 'invitedBy'] },
  branch_protections: { sourceCollection: 'branchprotections', target: 'branchProtection', fields: ['repository', 'branch', 'enabled', 'requiredApprovals', 'dismissStaleReviews'] },
  releases: { sourceCollection: 'releases', target: 'release', fields: ['repository', 'tagName', 'title', 'description', 'author', 'status', 'publishedAt'] },
  tags: { sourceCollection: 'tags', target: 'tag', fields: ['repository', 'name', 'commitId', 'creator'] },
  organization_memberships: { sourceCollection: 'organizationmemberships', target: 'organizationMembership', fields: ['organization', 'user', 'role'] },
  teams: { sourceCollection: 'teams', target: 'team', fields: ['name', 'organization', 'description', 'createdBy'] },
  team_memberships: { sourceCollection: 'teammemberships', target: 'teamMembership', fields: ['team', 'user', 'role'] },
  team_repo_permissions: { sourceCollection: 'teamrepopermissions', target: 'teamRepoPermission', fields: ['repository', 'team', 'role'] },
  activities: { sourceCollection: 'activities', target: 'activity', fields: ['actor', 'type', 'repository', 'issue', 'pullRequest', 'tag', 'release', 'commitId', 'metadata'] },
  notifications: { sourceCollection: 'notifications', target: 'notification', fields: ['recipient', 'actor', 'type', 'repository', 'issue', 'pullRequest', 'comment', 'release', 'read', 'message'] },
};

function isObjectId(value) {
  return value && typeof value === 'object' && typeof value.toHexString === 'function';
}

function normalizeValue(value, { json = false } = {}) {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return json ? value.toISOString() : value;
  if (isObjectId(value)) return value.toHexString();
  if (Buffer.isBuffer(value)) return value.toString('base64');
  if (Array.isArray(value)) return value.map((item) => normalizeValue(item, { json }));
  if (typeof value === 'object') {
    if (typeof value.toString === 'function' && value._bsontype && value._bsontype !== 'ObjectId') {
      return value.toString();
    }
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, normalizeValue(child, { json })]));
  }
  return value;
}

function idString(value, fieldName = '_id') {
  if (isObjectId(value)) return value.toHexString();
  if (typeof value === 'string' && value.length === 24) return value;
  throw new Error(`Invalid or missing ${fieldName}; expected a Mongo ObjectId or 24-character string`);
}

const JSON_FIELDS = {
  pullRequest: new Set(['reviews', 'comments']),
  activity: new Set(['metadata']),
};
const ARRAY_FIELDS = {
  user: new Set(['repositories', 'followedUsers', 'starRepo']),
  repository: new Set(['branches']),
};

function sourceDate(value, fieldName, documentId) {
  if (value === null || value === undefined) {
    throw new Error(`Source document ${documentId} is missing required ${fieldName} timestamp.`);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Source document ${documentId} has an invalid ${fieldName} timestamp.`);
  }
  return date;
}

function mapDocument(document, definition, { defer = [] } = {}) {
  const { fields, target } = definition;
  const id = idString(document._id);
  const data = { id };
  for (const field of fields) {
    if (defer.includes(field)) {
      data[field] = null;
    } else if (document[field] !== undefined) {
      // Mongoose defaults these arrays to empty and controllers treat them as
      // empty. Normalize explicit null legacy values to PostgreSQL's
      // non-nullable array contract instead of aborting a whole collection.
      if (ARRAY_FIELDS[target]?.has(field) && document[field] === null) {
        data[field] = [];
      } else {
        data[field] = normalizeValue(document[field], { json: JSON_FIELDS[target]?.has(field) === true });
      }
    }
  }
  const createdAt = sourceDate(document.createdAt, 'createdAt', id);
  const updatedAt = sourceDate(document.updatedAt, 'updatedAt', id);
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
    const mapped = batch.map((document) => mapDocument(document, definition, { defer: deferFields }));
    await delegate.createMany({ data: mapped, skipDuplicates: true });
    await verifyIds(delegate, mapped.map((item) => item.id), tableName);
    scanned += mapped.length;
    batches += 1;
    batch = [];
  };

  const cursor = sourceCollection(definition).find({});
  for await (const document of cursor) {
    batch.push(document);
    if (batch.length >= BATCH_SIZE) await flush();
  }
  await flush();
  return { sourceDocuments: scanned, batches, targetRowsAfterImport: await countRows(delegate) };
}

async function restoreDeferredRelations(tableName, definition, fieldName) {
  let updated = 0;
  const cursor = sourceCollection(definition).find({ [fieldName]: { $ne: null, $exists: true } });
  for await (const document of cursor) {
    const id = idString(document._id);
    const value = idString(document[fieldName], fieldName);
    await prisma[definition.target].update({ where: { id }, data: { [fieldName]: value, updatedAt: sourceDate(document.updatedAt, 'updatedAt', id) } });
    updated += 1;
  }
  return { tableName, relation: fieldName, restored: updated };
}

async function verifyUserArrayReferences() {
  const users = await prisma.user.findMany({
    select: { id: true, repositories: true, followedUsers: true, starRepo: true }
  });
  const referenceSets = {
    repositories: new Set(users.flatMap((user) => user.repositories || [])),
    starRepo: new Set(users.flatMap((user) => user.starRepo || [])),
    followedUsers: new Set(users.flatMap((user) => user.followedUsers || []))
  };
  const missing = [];

  for (const field of ['repositories', 'starRepo', 'followedUsers']) {
    const target = field === 'followedUsers' ? prisma.user : prisma.repository;
    const values = [...referenceSets[field]];
    const existing = new Set();
    for (let offset = 0; offset < values.length; offset += 500) {
      const batch = values.slice(offset, offset + 500);
      const rows = await target.findMany({
        where: { id: { in: batch } },
        select: { id: true }
      });
      for (const row of rows) existing.add(row.id);
    }
    const missingIds = values.filter((value) => !existing.has(value));
    if (missingIds.length) {
      missing.push({ field, missingCount: missingIds.length, sampleIds: missingIds.slice(0, 10) });
    }
  }

  if (missing.length) {
    throw new Error(
      'Dangling user array references must be reconciled before cutover: ' +
      JSON.stringify(missing)
    );
  }
  return {
    checkedUsers: users.length,
    references: Object.fromEntries(
      Object.entries(referenceSets).map(([field, values]) => [field, values.size])
    )
  };
}

async function main() {
  const sourceUri = process.env.MONGO_SOURCE_URI || process.env.MONGO_URI;
  if (!sourceUri) {
    throw new Error('Set MONGO_SOURCE_URI (or MONGO_URI on the migration host) to the source MongoDB connection string. It is read only and must not be committed.');
  }
  if (!process.env.DATABASE_URL || !process.env.DATABASE_URL_UNPOOLED) {
    throw new Error('Set DATABASE_URL (pooled) and DATABASE_URL_UNPOOLED (direct) for the Neon target.');
  }
  if (!APPLY) {
    console.log('DRY RUN: no rows will be written. Pass --apply only after writes to the source app are frozen and the target schema is deployed.');
  }

  mongoClient = new MongoClient(sourceUri, { readPreference: 'primary' });
  await mongoClient.connect();
  mongoDb = mongoClient.db();
  console.log(`MongoDB source connected. Batch size: ${BATCH_SIZE}. Mode: ${APPLY ? 'APPLY' : 'DRY RUN'}.`);

  const sourceCounts = {};
  for (const [table, definition] of Object.entries(models)) {
    sourceCounts[table] = await sourceCollection(definition).countDocuments({});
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
    if (targetCount !== sourceCount) discrepancies.push({ table, sourceCount, targetCount });
  }
  if (discrepancies.length) {
    throw new Error('Row-count verification failed: ' + JSON.stringify(discrepancies));
  }

  const arrayReferenceValidation = await verifyUserArrayReferences();
  console.log('User array-reference verification passed:', JSON.stringify(arrayReferenceValidation));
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
    await Promise.allSettled([mongoClient?.close(), prisma.$disconnect()]);
  });
