import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    throw new Error("DATABASE_URL is required to initialize Prisma PostgreSQL.");
}

const adapter = new PrismaPg({
    connectionString,
    // Keep pool behavior bounded for Neon serverless and small Render instances.
    max: Number.parseInt(process.env.PG_POOL_MAX || "5", 10),
    connectionTimeoutMillis: Number.parseInt(process.env.PG_CONNECT_TIMEOUT_MS || "10000", 10),
    idleTimeoutMillis: Number.parseInt(process.env.PG_IDLE_TIMEOUT_MS || "30000", 10),
});

const prisma = new PrismaClient({ adapter });

export default prisma;
