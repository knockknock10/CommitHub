import prisma from '../../config/prisma.js';
import { assertDisposableTestDatabase } from '../../config/testDatabaseGuard.js';

const TABLES = [
    'notifications', 'activities', 'review_comments', 'issue_comments', 'issues',
    'pull_requests', 'branch_protections', 'tags', 'releases', 'collaborators',
    'team_repo_permissions', 'team_memberships', 'teams', 'organization_memberships',
    'repositories', 'organizations', 'users'
];

export const connectTestDB = async () => {
    assertDisposableTestDatabase();
    await prisma.$connect();
    await dropDatabase();
};

export const dropDatabase = async () => {
    assertDisposableTestDatabase();
    const tableNames = TABLES.map((name) => '"' + name + '"').join(', ');
    await prisma.$executeRawUnsafe('TRUNCATE TABLE ' + tableNames + ' CASCADE');
};

export const disconnectTestDB = async () => {
    await prisma.$disconnect();
};

export const clearCollections = async (modelList) => {
    await Promise.all(modelList.map((model) => model.deleteMany({})));
};
