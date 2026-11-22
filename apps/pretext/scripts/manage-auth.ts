import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openLocalAuth } from "./local-auth.ts";

const [action, address, newPassword] = process.argv.slice(2);
const email = address?.trim().toLowerCase();
const isApprove = action === "approve" && email;
const isPassword = action === "password" && email && newPassword;
if (action !== "migrate" && !isApprove && !isPassword) {
  throw new Error("Use migrate, approve <email> or password <email> <new>.");
}

const passwordSql = (placeholder: (n: number) => string) =>
  `UPDATE account SET password = ${placeholder(1)} WHERE "providerId" = 'credential' AND "userId" = (SELECT id FROM "user" WHERE email = ${placeholder(2)})`;

if (process.env.PRETEXT_DATABASE_URL) {
  const { productionAuth } = await import("../server/production.ts");
  const { auth, database } = productionAuth();
  try {
    if (action === "migrate") {
      await (await auth.$context).runMigrations();
    } else if (isPassword) {
      const hash = await (await auth.$context).password.hash(newPassword);
      const result = await database.query(
        passwordSql((n) => `$${n}`),
        [hash, email]
      );
      if (!result.rowCount) {
        throw new Error("No password account for that email.");
      }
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
  const { auth, db } = await openLocalAuth(directory, {});
  try {
    if (isPassword) {
      const hash = await (await auth.$context).password.hash(newPassword);
      const result = db.prepare(passwordSql(() => "?")).run(hash, email);
      if (!result.changes) {
        throw new Error("No password account for that email.");
      }
    } else if (isApprove) {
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
