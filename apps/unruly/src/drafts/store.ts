import { useSyncExternalStore } from "react";

/**
 * Drafts and the person's own settings, kept in this browser until the app
 * has its own server. Every read and write is guarded: a private window or
 * blocked storage gives an empty list, never a broken page.
 */

export type DraftStatus = "draft" | "in-review" | "scheduled" | "posted";

export interface Draft {
  angle: string;
  id: string;
  postedAt?: string;
  scheduledFor?: string;
  status: DraftStatus;
  storyId: string;
  storyTitle: string;
  /** Plain text, as LinkedIn takes it: paragraphs split by blank lines. */
  text: string;
  updatedAt: string;
}

export interface Profile {
  delivery: "email" | "slack" | "app";
  deliveryTime: string;
  linkedInConnected: boolean;
  name: string;
  /** Words that must never appear in a post: names, products, prices. */
  never: string[];
  role: string;
  topics: string[];
  /** Past posts, so drafts can be checked against how the person writes. */
  voiceSamples: string;
}

const DRAFTS = "unruly:drafts";
const PROFILE = "unruly:profile";

export const DEFAULT_PROFILE: Profile = {
  delivery: "email",
  deliveryTime: "07:00",
  linkedInConnected: false,
  name: "Alex Bell",
  never: ["pricing", "discount"],
  role: "Head of Operations",
  topics: ["Robotics and automation", "Warehousing", "Manufacturing"],
  voiceSamples: "",
};

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const listeners = new Set<() => void>();
const cache = new Map<string, unknown>();

const write = (key: string, value: unknown) => {
  cache.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Kept for this visit only.
  }
  for (const listener of listeners) {
    listener();
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const snapshot =
  <T>(key: string, fallback: T) =>
  () => {
    if (!cache.has(key)) {
      cache.set(key, read(key, fallback));
    }
    return cache.get(key) as T;
  };

const draftsNow = snapshot<Draft[]>(DRAFTS, []);
const profileNow = snapshot<Profile>(PROFILE, DEFAULT_PROFILE);

export const useDrafts = (): Draft[] =>
  useSyncExternalStore(subscribe, draftsNow, draftsNow);

export const useProfile = (): Profile => {
  const saved = useSyncExternalStore(subscribe, profileNow, profileNow);
  return { ...DEFAULT_PROFILE, ...saved };
};

export const saveProfile = (patch: Partial<Profile>) =>
  write(PROFILE, { ...profileNow(), ...patch });

const newId = () =>
  `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Saves a draft (a new one when it has no id) and returns it as saved. */
export const saveDraft = (
  draft: Omit<Draft, "id" | "updatedAt"> & { id?: string }
): Draft => {
  const saved: Draft = {
    ...draft,
    id: draft.id ?? newId(),
    updatedAt: new Date().toISOString(),
  };
  const others = draftsNow().filter((d) => d.id !== saved.id);
  write(DRAFTS, [saved, ...others]);
  return saved;
};

export const deleteDraft = (id: string) =>
  write(
    DRAFTS,
    draftsNow().filter((d) => d.id !== id)
  );
