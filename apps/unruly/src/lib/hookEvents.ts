/**
 * What the app can tell another system about, for the Admin page and the
 * sender alike. Plain data, so the browser can read it too.
 */
export const HOOK_EVENTS = {
  "draft.approved": "An admin approved a post",
  "draft.in_review": "An author sent a post for review",
  "draft.posted": "An author posted",
  "draft.sent_back": "An admin sent a post back with a note",
  "user.created": "A person joined or was added",
} as const;

export type HookEvent = keyof typeof HOOK_EVENTS;
export const HOOK_EVENT_KEYS = Object.keys(HOOK_EVENTS) as HookEvent[];

export const isHookEvent = (value: unknown): value is HookEvent =>
  typeof value === "string" && value in HOOK_EVENTS;
