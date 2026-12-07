import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // The CLI must use the direct Neon endpoint for schema migrations.
    url: env("DATABASE_URL_UNPOOLED"),
  },
});
