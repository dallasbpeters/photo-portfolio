import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { schema } from "./schema";

/**
 * The app's database, through Neon's HTTP driver: one request per query,
 * no pool to keep alive between serverless calls. Made on first use, so a
 * build without DATABASE_URL still compiles.
 */

let made: ReturnType<typeof drizzle<typeof schema>> | null = null;

export const db = () => {
  if (!made) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set");
    }
    made = drizzle(neon(url), { schema });
  }
  return made;
};
