import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { toNodeHandler } from "better-auth/node";
import type { Connect, Plugin } from "vite";
import {
  createPretextAuth,
  mailFromOf,
  sendResetEmail,
} from "../server/auth.ts";

export async function openLocalAuth(
  directory: string,
  env: Record<string, string | undefined>
) {
  mkdirSync(directory, { mode: 0o700, recursive: true });
  const secretFile = join(directory, "secret");
  try {
    writeFileSync(secretFile, randomBytes(32).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
      throw error;
    }
  }
  const db = new DatabaseSync(join(directory, "accounts.sqlite"));
  const auth = createPretextAuth(
    {
      baseURL: {
        allowedHosts: ["localhost:*", "127.0.0.1:*"],
        protocol: "http",
      },
      database: db,
      secret: readFileSync(secretFile, "utf8"),
    },
    async (email, url) => {
      const from = mailFromOf(env);
      if (env.RESEND_API_KEY && from) {
        await sendResetEmail(env.RESEND_API_KEY, from, email, url);
        return;
      }
      // No mail set up: the link goes to a file, and the terminal says so,
      // rather than the reset looking sent when nothing was.
      const file = join(directory, `reset-${randomUUID()}.txt`);
      writeFileSync(file, `To: ${email}\n\n${url}\n`, { mode: 0o600 });
      console.warn(
        `Pretext: no RESEND_API_KEY and sender address, so the reset link for ${email} was written to ${file}`
      );
    }
  );
  try {
    await (await auth.$context).runMigrations();
    return { auth, db };
  } catch (error) {
    db.close();
    throw error;
  }
}

export function localAuth(
  directory: string,
  env: Record<string, string | undefined>
): Plugin {
  async function mount(server: {
    middlewares: Connect.Server;
    httpServer: { once: (event: "close", cb: () => void) => unknown } | null;
  }) {
    const { auth, db } = await openLocalAuth(directory, env);
    const handle = toNodeHandler(auth);
    server.httpServer?.once("close", () => db.close());
    server.middlewares.use((req, res, next) => {
      if (req.url?.startsWith("/api/auth/")) {
        handle(req, res).catch(next);
      } else {
        next();
      }
    });
  }
  return {
    configurePreviewServer: mount,
    configureServer: mount,
    name: "pretext-local-auth",
  };
}
