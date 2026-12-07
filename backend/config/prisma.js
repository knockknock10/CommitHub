import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    throw new Error("DATABASE_URL is required to initialize Prisma PostgreSQL.");
}

function positiveIntegerEnvironmentValue(name, fallback) {
    const value = process.env[name] || String(fallback);
    if (!/^[1-9][0-9]*$/.test(value)) {
        throw new Error(name + ' must be a positive integer; received ' + value + '.');
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
        throw new Error(name + ' must be a safe positive integer.');
    }
    return parsed;
}

const adapter = new PrismaPg({
    connectionString,
    // Keep pool behavior bounded for Neon serverless and small Render instances.
    max: positiveIntegerEnvironmentValue("PG_POOL_MAX", 5),
    connectionTimeoutMillis: positiveIntegerEnvironmentValue("PG_CONNECT_TIMEOUT_MS", 10000),
    idleTimeoutMillis: positiveIntegerEnvironmentValue("PG_IDLE_TIMEOUT_MS", 30000),
});

const prisma = new PrismaClient({ adapter });

export default prisma;
