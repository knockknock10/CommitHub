import prisma from '../../config/prisma.js';

const TABLES = [
    'notifications', 'activities', 'review_comments', 'issue_comments', 'issues',
    'pull_requests', 'branch_protections', 'tags', 'releases', 'collaborators',
    'team_repo_permissions', 'team_memberships', 'teams', 'organization_memberships',
    'repositories', 'organizations', 'users'
];

export const connectTestDB = async () => {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for PostgreSQL integration tests.');
    await prisma.$connect();
    await dropDatabase();
};

export const dropDatabase = async () => {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${TABLES.map((name) => `"${name}"`).join(', ')} CASCADE`);
};

export const disconnectTestDB = async () => {
    await prisma.$disconnect();
};

export const clearCollections = async (modelList) => {
    await Promise.all(modelList.map((model) => model.deleteMany({})));
};
