import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// The address Vercel's Neon integration writes; `vercel env pull` brings it.
config({ path: ".env.local" });

export default defineConfig({
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  dialect: "postgresql",
  out: "./drizzle",
  schema: "./src/db/schema.ts",
});
