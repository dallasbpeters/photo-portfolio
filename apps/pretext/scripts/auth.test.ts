import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openLocalAuth } from "./local-auth.ts";

test("access approval, persistent sessions, password recovery and sign-out", async () => {
  const directory = await mkdtemp(join(tmpdir(), "pretext-auth-"));
  let runtime = await openLocalAuth(directory, {});
  const origin = "http://localhost:5192";
  const email = "reviewer@example.test";
  const password = "private-test-credential";
  function request(route: string, body?: object, cookie = "") {
    return runtime.auth.handler(
      new Request(`${origin}/api/auth/${route}`, {
        body: body && JSON.stringify(body),
        headers: { "content-type": "application/json", cookie, origin },
        method: body ? "POST" : "GET",
      })
    );
  }
  try {
    const signup = await request("sign-up/email", {
      approved: true,
      email,
      name: "Kit Reviewer",
      password,
    });
    assert.equal(signup.status, 200);
    assert.equal(signup.headers.get("set-cookie"), null);
    const pending = await request("sign-in/email", { email, password });
    assert.equal(pending.status, 403);
    runtime.db
      .prepare('UPDATE "user" SET approved = 1 WHERE email = ?')
      .run(email);
    const signin = await request("sign-in/email", { email, password });
    assert.equal(signin.status, 200);
    assert.ok(
      signin.headers.get("set-cookie")?.toLowerCase().includes("httponly")
    );
    const [cookie] = signin.headers.getSetCookie()[0].split(";");
    runtime.db.close();
    runtime = await openLocalAuth(directory, {});
    assert.equal(
      (await (await request("get-session", undefined, cookie)).json()).user
        .email,
      email
    );
    assert.equal(await (await request("get-session")).json(), null);

    const redirectTo = `${origin}/#/reset`;
    assert.equal(
      (await request("request-password-reset", { email, redirectTo })).status,
      200
    );
    const mail = (await readdir(directory)).find((name) =>
      name.startsWith("reset-")
    );
    assert.ok(mail);
    const link = (await readFile(join(directory, mail), "utf8"))
      .trim()
      .split("\n")
      .at(-1);
    assert.ok(link);
    const redirect = await runtime.auth.handler(new Request(link));
    const location = new URL(redirect.headers.get("location") ?? "");
    assert.equal(location.hash, "#/reset");
    const token = location.searchParams.get("token");
    assert.ok(token);
    const newPassword = "changed-test-credential";
    assert.equal(
      (await request("reset-password", { newPassword, token })).status,
      200
    );
    assert.equal(
      await (await request("get-session", undefined, cookie)).json(),
      null
    );
    assert.equal(
      (await request("sign-in/email", { email, password })).status,
      401
    );
    assert.ok(
      (await request("reset-password", { newPassword, token })).status >= 400
    );
    const again = await request("sign-in/email", {
      email,
      password: newPassword,
    });
    assert.equal(again.status, 200);
    const [fresh] = again.headers.getSetCookie()[0].split(";");
    assert.equal((await request("sign-out", {}, fresh)).status, 200);
    assert.equal(
      await (await request("get-session", undefined, fresh)).json(),
      null
    );
  } finally {
    runtime.db.close();
    await rm(directory, { force: true, recursive: true });
  }
});
