import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openLocalAuth } from "./local-auth.ts";

const [action, address] = process.argv.slice(2);
const email = address?.trim().toLowerCase();
if (action !== "migrate" && !(action === "approve" && email)) {
  throw new Error("Use migrate or approve <email>.");
}

if (process.env.PRETEXT_DATABASE_URL) {
  const { productionAuth } = await import("../server/production.ts");
  const { auth, database } = productionAuth();
  try {
    if (action === "migrate") {
      await (await auth.$context).runMigrations();
    } else {
      const result = await database.query(
        'UPDATE "user" SET approved = true WHERE email = $1',
        [email]
      );
      if (!result.rowCount) {
        throw new Error("No access request for that email.");
      }
    }
  } finally {
    await database.end();
  }
} else {
  const directory = resolve(
    fileURLToPath(new URL("../.local/auth", import.meta.url))
  );
  const { db } = await openLocalAuth(directory, {});
  try {
    if (action === "approve" && email) {
      const result = db
        .prepare('UPDATE "user" SET approved = 1 WHERE email = ?')
        .run(email);
      if (!result.changes) {
        throw new Error("No access request for that email.");
      }
    }
  } finally {
    db.close();
  }
}
