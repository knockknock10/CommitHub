import prisma from './prisma.js';

const connectDB = async () => {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is required to connect CommitHub to PostgreSQL.');
    }
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    console.log('PostgreSQL Connected.');
    return prisma;
};

export default connectDB;
