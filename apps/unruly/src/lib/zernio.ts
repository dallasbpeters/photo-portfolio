import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profile } from "@/db/schema";
import { readSent, type Sent } from "./zernioSent";

/**
 * Posting to LinkedIn through Zernio (zernio.com, API v1), as the photo
 * site does. Each author has their own Zernio profile, made the first time
 * they connect, holding their own LinkedIn account: a post goes out as
 * them, from their account, now or at a time they pick. The key is the
 * site's (ZERNIO_API_KEY); its cost is part of the subscription.
 */

const API = "https://zernio.com/api/v1";

type Json = Record<string, unknown>;

export const zernioReady = (): boolean =>
  Boolean(process.env.ZERNIO_API_KEY?.trim());

const str = (v: unknown): string | null =>
  typeof v === "string" && v !== "" ? v : null;

const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

/** Zernio's reason for a refusal, wherever it put it. */
const reasonOf = (data: Json): string | null =>
  str(data.error) ?? str(data.message);

const call = async (
  path: string,
  init: { body?: unknown; method: "DELETE" | "GET" | "POST" }
): Promise<{ data: Json; ok: boolean }> => {
  const key = process.env.ZERNIO_API_KEY?.trim();
  if (!key) {
    throw new Error("Posting isn't set up yet.");
  }
  const response = await fetch(`${API}${path}`, {
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    method: init.method,
  });
  if (response.status === 401) {
    throw new Error(
      "Posting is down: Zernio refused the app's key. An admin needs to replace ZERNIO_API_KEY."
    );
  }
  const data = (await response.json().catch(() => ({}))) as Json;
  return { data, ok: response.ok };
};

/** The author's Zernio profile, made (and kept) the first time. */
export const profileIdFor = async (me: {
  id: string;
  name: string;
}): Promise<string> => {
  const [had] = await db()
    .select({ id: profile.zernioProfileId })
    .from(profile)
    .where(eq(profile.userId, me.id));
  if (had?.id) {
    return had.id;
  }
  // Zernio wants each profile's name unique: the id keeps it so.
  const { data, ok } = await call("/profiles", {
    body: {
      externalId: `unruly:${me.id}`,
      name: `Unruly · ${me.name} · ${me.id.slice(0, 8)}`,
    },
    method: "POST",
  });
  const made = str((data.profile as Json | undefined)?._id);
  if (!(ok && made)) {
    throw new Error(reasonOf(data) ?? "Zernio couldn't make a profile.");
  }
  await db()
    .insert(profile)
    .values({ userId: me.id, zernioProfileId: made })
    .onConflictDoUpdate({
      set: { zernioProfileId: made },
      target: profile.userId,
    });
  return made;
};

export interface LinkedInAccount {
  id: string;
  name: string;
}

/** The author's connected LinkedIn account, or null for none. */
export const linkedInOf = async (
  profileId: string
): Promise<LinkedInAccount | null> => {
  const { data, ok } = await call(
    `/accounts?profileId=${encodeURIComponent(profileId)}`,
    { method: "GET" }
  );
  if (!ok) {
    throw new Error(reasonOf(data) ?? "Zernio didn't answer.");
  }
  const account = list(data.accounts).find(
    (a) => a.platform === "linkedin" && a.isActive !== false
  );
  const id = str(account?._id);
  return account && id
    ? {
        id,
        name: str(account.displayName) ?? str(account.username) ?? "LinkedIn",
      }
    : null;
};

/** LinkedIn's sign-in, coming back to `returnTo` when it's done. */
export const linkedInConnectUrl = async (
  profileId: string,
  returnTo: string
): Promise<string> => {
  const query = new URLSearchParams({ profileId, redirect_url: returnTo });
  const { data, ok } = await call(`/connect/linkedin?${query}`, {
    method: "GET",
  });
  const url = str(data.authUrl);
  if (!(ok && url)) {
    throw new Error(reasonOf(data) ?? "Zernio couldn't start it.");
  }
  return url;
};

export const disconnectAccount = async (accountId: string) => {
  const { data, ok } = await call(
    `/accounts/${encodeURIComponent(accountId)}`,
    { method: "DELETE" }
  );
  if (!ok) {
    throw new Error(reasonOf(data) ?? "Zernio couldn't disconnect it.");
  }
};

/** The words to the author's LinkedIn, now or at `at` (ISO). */
export const sendToLinkedIn = async (
  accountId: string,
  text: string,
  at: string | null
): Promise<Sent> => {
  const { data } = await call("/posts", {
    body: {
      content: text,
      platforms: [{ accountId, platform: "linkedin" }],
      ...(at ? { scheduledFor: at } : { publishNow: true }),
    },
    method: "POST",
  });
  return readSent(data);
};

/** Where a sent post is now. */
export const readPost = async (providerId: string): Promise<Sent> => {
  const { data } = await call(`/posts/${encodeURIComponent(providerId)}`, {
    method: "GET",
  });
  return readSent(data);
};

/** Takes a scheduled post back before it goes out. */
export const cancelPost = async (providerId: string) => {
  const { data, ok } = await call(`/posts/${encodeURIComponent(providerId)}`, {
    method: "DELETE",
  });
  if (!ok) {
    throw new Error(reasonOf(data) ?? "Zernio couldn't take it back.");
  }
};
