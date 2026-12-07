import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  // Client generation does not need a datasource URL. Migration commands use
  // the direct Neon endpoint when configured and Prisma reports a missing
  // datasource URL if a migration is attempted without either database URL.
  datasource: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
    ? { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL }
    : undefined,
});
