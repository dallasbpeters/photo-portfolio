"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth, requireAdmin } from "@/lib/auth";

/**
 * What an admin does to accounts, through Better Auth's admin plugin, which
 * checks the caller is an admin again on every call. An admin can't demote,
 * block or delete themselves, so the app is never left with no admin by
 * accident.
 */

export interface AdminResult {
  error: string | null;
}

const done = (): AdminResult => {
  revalidatePath("/admin");
  return { error: null };
};

const failed = (e: unknown): AdminResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

const notMe = async (userId: string) => {
  const me = await requireAdmin();
  if (me.id === userId) {
    throw new Error("You can't do that to your own account.");
  }
};

export async function addPerson(input: {
  email: string;
  name: string;
  password: string;
  role: "admin" | "user";
}): Promise<AdminResult> {
  try {
    await requireAdmin();
    await auth().api.createUser({
      body: {
        email: input.email.trim().toLowerCase(),
        name: input.name.trim() || input.email.trim(),
        password: input.password,
        role: input.role === "admin" ? "admin" : "user",
      },
      headers: await headers(),
    });
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function setRole(
  userId: string,
  role: "admin" | "user"
): Promise<AdminResult> {
  try {
    await notMe(userId);
    await auth().api.setRole({
      body: { role, userId },
      headers: await headers(),
    });
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function setBlocked(
  userId: string,
  blocked: boolean
): Promise<AdminResult> {
  try {
    await notMe(userId);
    if (blocked) {
      await auth().api.banUser({
        body: { banReason: "Blocked by an admin", userId },
        headers: await headers(),
      });
    } else {
      await auth().api.unbanUser({
        body: { userId },
        headers: await headers(),
      });
    }
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function setPassword(
  userId: string,
  password: string
): Promise<AdminResult> {
  try {
    await requireAdmin();
    if (password.length < 10) {
      throw new Error("A password needs at least 10 characters.");
    }
    await auth().api.setUserPassword({
      body: { newPassword: password, userId },
      headers: await headers(),
    });
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function removePerson(userId: string): Promise<AdminResult> {
  try {
    await notMe(userId);
    await auth().api.removeUser({ body: { userId }, headers: await headers() });
    return done();
  } catch (e) {
    return failed(e);
  }
}
