import { cleanPageStyles } from "../../config/pageStyles.js";
import { newItemId } from "../../config/proposal.js";
import type { ReviewImage, ReviewScreen } from "../../config/review.js";
import {
  REFERENCE_NAMES,
  type ReferenceCheck,
  SEVERITIES,
  sanitizeChecks,
} from "../../config/reviewChecks.js";
import { agentStyles, confirmAgentImage } from "./reviewImages.js";

/**
 * The eve audit agent, as the Reviews feature uses it: it signs in to an app
 * that needs a login, finds its key pages and screenshots them.
 *
 * The agent lives in agents/audit and deploys as its own Vercel project
 * (audit-agent). This file talks to its HTTP API directly — a session per
 * capture, read back from the session's recorded events — so the site needs no
 * eve dependency. A capture
 * takes minutes, so it is started and then polled rather than awaited.
 *
 * The agent never gets write access to this site's database or its public
 * photo store. It saves each screenshot to the private review store it shares
 * with this site (_lib/reviewImages.ts) and hands back a signed link; this
 * site checks the picture is there and keeps its plain address.
 */

const TRAILING_SLASHES = /\/+$/;

const agentUrl = (): string =>
  (process.env.EVE_AGENT_URL ?? "").trim().replace(TRAILING_SLASHES, "");
const agentToken = (): string => (process.env.EVE_API_TOKEN ?? "").trim();

export const isReviewAgentConfigured = (): boolean =>
  Boolean(agentUrl() && agentToken());

const headers = (): Record<string, string> => ({
  authorization: `Bearer ${agentToken()}`,
  "content-type": "application/json",
});

/** What the agent returns for one screen, before this site stores the picture. */
export interface AgentScreen {
  image: ReviewImage;
  sourceUrl: string;
  title: string;
  viewport: "desktop" | "mobile";
}

const IMAGE_SCHEMA = {
  additionalProperties: false,
  properties: {
    height: { type: "integer" },
    url: { type: "string" },
    width: { type: "integer" },
  },
  required: ["height", "url", "width"],
  type: "object",
};

const CHECK_SCHEMA = {
  additionalProperties: false,
  properties: {
    observations: {
      items: {
        additionalProperties: false,
        properties: {
          detail: {
            description:
              "What you saw, where, and what it means for the people using it.",
            type: "string",
          },
          screen: {
            description: "The title of the captured screen it was seen on.",
            type: "string",
          },
          severity: { enum: [...SEVERITIES], type: "string" },
        },
        required: ["detail", "screen", "severity"],
        type: "object",
      },
      type: "array",
    },
    reference: { enum: REFERENCE_NAMES, type: "string" },
    status: { enum: ["pass", "opportunity", "attention"], type: "string" },
    summary: {
      description: "2-3 sentences: how the app measures up to this reference.",
      type: "string",
    },
  },
  required: ["observations", "reference", "status", "summary"],
  type: "object",
};

export const CAPTURE_SCHEMA = {
  additionalProperties: false,
  properties: {
    checks: {
      description:
        "One entry per reference, every reference, in the order given in the request.",
      items: CHECK_SCHEMA,
      type: "array",
    },
    note: {
      description: "One sentence on what was captured, or why it failed.",
      type: "string",
    },
    screens: {
      items: {
        additionalProperties: false,
        properties: {
          image: IMAGE_SCHEMA,
          sourceUrl: { type: "string" },
          title: { type: "string" },
          viewport: { enum: ["desktop", "mobile"], type: "string" },
        },
        required: ["image", "sourceUrl", "title", "viewport"],
        type: "object",
      },
      type: "array",
    },
  },
  required: ["checks", "note", "screens"],
  type: "object",
};

/**
 * Pages the sign-in agent captures: twelve unless asked, at most fifteen.
 * Each is shot at two widths, so fifteen pages is thirty review screens.
 */
export const DEFAULT_AGENT_PAGES = 12;
export const MAX_AGENT_PAGES = 15;

/** The client's brief, and how it changes what the agent visits first. */
/**
 * With a brief, the capture is a checklist, not a tour: the agent lists
 * every flow, screen and state the brief names, walks each flow step by
 * step, and says which items it could not reach. Without this it stopped
 * after a handful of top-level pages and the brief's flows went unseen.
 */
const briefLines = (brief: string): string[] =>
  brief
    ? [
        "",
        "The client's brief for this review is below. It is your capture checklist, and it comes before everything above about choosing pages.",
        "1. Before capturing anything, read the brief and write out (for yourself) every flow, screen, step, state and role it names: for example a creation flow, each stage of a pipeline, a reader or editor view, an export dialog, empty and filled states, an approver's view.",
        "2. Walk each flow from its start to its end, the way a user would, and capture every step it names, not only the first page of each area. Open each tab, card, panel, menu and dialog the brief mentions. Where a step needs an item that already exists (a project at a later stage, a finding with results), open an existing one rather than creating one.",
        "3. Capture each brief step at desktop width. Capture a mobile shot only of the first screen in each area, so the pages go to the flows.",
        "4. Use all of your pages. Do not stop while a brief item is still uncaptured and you have pages left. If an item truly cannot be reached without changing data, or the account cannot see it, move on.",
        "5. In `note`, list each brief item you could not capture and why.",
        "<brief>",
        brief,
        "</brief>",
      ]
    : [];

export const captureMessage = ({
  brief = "",
  loginUrl,
  pages,
  url,
}: {
  brief?: string;
  loginUrl: string | null;
  pages: number;
  url: string;
}): string =>
  [
    "Capture screens for a client review, then validate the app against every audit reference in your instructions.",
    "",
    `Start URL: ${url}`,
    loginUrl
      ? `Login page: ${loginUrl} — call log_in with it when the app asks you to sign in.`
      : "If the app asks you to sign in, call log_in with the sign-in page's URL.",
    brief
      ? `Capture the start page and up to ${pages - 1} more pages (see the brief steps below for widths).`
      : `Capture the start page and up to ${pages - 1} more pages, each at desktop and mobile width.`,
    "Go deep, not just wide. First open the main navigation (and any side menus, account menu and settings) and list the app's sections. Then, within each section, go at least two levels in: from a list to an item's detail page, from settings to each settings tab, from an index to a create or edit form (open it, never submit it). Open dialogs, drawers and menus that a page offers, and capture any empty, loading or error state you reach without changing data.",
    brief
      ? "Skip marketing pages, legal pages and duplicates of a screen you already have."
      : "Spend the pages on different kinds of screen: one list page per section rather than five near-identical ones, and the deeper pages a real user would reach to get work done. Skip marketing pages, legal pages and duplicates of a screen you already have.",
    "Look, never change anything in the app.",
    ...briefLines(brief),
    "",
    "Then validate, one reference at a time, and return one `checks` entry for each of these, in this order:",
    ...REFERENCE_NAMES.map((name) => `- ${name}`),
    "For each, apply that reference's checklist to the pages you visited: use the live browser (snapshots, open menus, hover and focus states, the flow between pages) as well as the screenshots. Give observations naming the screen and the element, with a severity from the Severity Model; use Pass for what clearly meets the reference. A reference that does not apply to this app still gets an entry that says why.",
  ].join("\n");

/**
 * One flow only, for "Review a flow": the agent follows the designer's goal
 * from the start page and captures each step, and nothing else. The audit
 * runs on the site afterwards, so the agent's own checks are skipped.
 */
export const flowMessage = ({
  flow,
  loginUrl,
  pages,
  url,
}: {
  flow: string;
  loginUrl: string | null;
  pages: number;
  url: string;
}): string =>
  [
    "Capture ONE user flow for a client review. Nothing else.",
    "",
    `Start URL: ${url}`,
    loginUrl
      ? `Login page: ${loginUrl} — call log_in with it when the app asks you to sign in.`
      : "If the app asks you to sign in, call log_in with the sign-in page's URL.",
    "The flow, in the designer's words:",
    "<flow>",
    flow,
    "</flow>",
    "",
    "1. Sign in if asked, then go to the start URL.",
    "2. Do the flow the way a user would, one step at a time. Capture the start page, then capture again after every step that changes what is on screen: a new page, a dialog or drawer, a tab, a filled or loading or empty state, the final screen.",
    `3. Capture at desktop width only, at most ${pages} screens, in the order a user meets them. Give each a title naming the step, e.g. "Reviewer Response — 2. Choose reviewer comments".`,
    "4. Stay inside this flow. Do not open the main navigation to tour other sections, and do not capture pages outside the flow.",
    "5. Where a step needs an item that already exists (a manuscript, a project), open that existing item. You may click buttons that move the flow forward (Begin, Next, Continue, tabs), but never delete anything, send anything to other people, or pay.",
    "6. If you cannot reach a step, stop there and say which step and why in `note`.",
    "Return `checks` as an empty list.",
  ].join("\n");

/** Starts a capture. Resolves with the agent session's id. */
export const startCapture = (input: {
  brief?: string;
  flow?: string;
  loginUrl: string | null;
  pages: number;
  url: string;
}): Promise<string> =>
  startSession({
    // The login page goes as client context: the agent's channel stores it
    // before the model runs and never shows it to the model, so its log_in
    // tool types credentials on that origin only, whatever a page says.
    clientContext: { loginUrl: input.loginUrl ?? input.url },
    message: input.flow
      ? flowMessage({ ...input, flow: input.flow })
      : captureMessage(input),
    outputSchema: CAPTURE_SCHEMA,
  });

export interface Fact {
  data?: Record<string, unknown> & {
    capability?: { name?: string };
    error?: { message?: string };
    input?: { url?: string };
    kind?: string;
    outcome?: string;
    value?: unknown;
  };
  type: string;
}

/** The recorded events in an NDJSON stream, in order. Progress lines are skipped. */
export const parseFacts = (ndjson: string): Fact[] =>
  ndjson
    .split("\n")
    .filter((line) => line.trim())
    .flatMap((line) => {
      try {
        const record = JSON.parse(line) as { facts?: Fact[] };
        return Array.isArray(record.facts) ? record.facts : [];
      } catch {
        return [];
      }
    });

export type CaptureState =
  | { state: "running"; phase: string }
  | {
      checks: ReferenceCheck[];
      note: string;
      screens: AgentScreen[];
      state: "done";
    }
  | { state: "failed"; error: string };

const describeCall = (name = "", url = ""): string | null => {
  if (name === "log_in") {
    return "Signing in…";
  }
  if (name === "browser__open") {
    return url ? `Opening ${url}…` : "Opening a page…";
  }
  if (name === "capture_screen") {
    return "Taking screenshots…";
  }
  if (name.startsWith("browser__")) {
    return "Exploring the app…";
  }
  return null;
};

/** The end of a capture: its result, or why it stopped. */
const settled = (
  facts: Fact[],
  outcome: string | undefined,
  result: unknown
): CaptureState => {
  if (outcome !== "completed") {
    // The reason is on the session's end, which can be recorded after this.
    return { error: stoppedReason(facts, outcome), state: "failed" };
  }
  const value = (result ?? {}) as {
    checks?: unknown;
    note?: unknown;
    screens?: unknown;
  };
  return {
    checks: sanitizeChecks(value.checks),
    note: typeof value.note === "string" ? value.note : "",
    screens: Array.isArray(value.screens)
      ? (value.screens as AgentScreen[])
      : [],
    state: "done",
  };
};

/** Where any agent session stands: still working, stopped, or its raw result. */
export type SessionOutcome =
  | { phase: string; state: "running" }
  | { error: string; state: "failed" }
  | {
      facts: Fact[];
      outcome: string | undefined;
      result: unknown;
      state: "settled";
    };

export const sessionOutcome = (
  facts: Fact[],
  firstPhase = "Starting the browser…"
): SessionOutcome => {
  let phase = firstPhase;
  let result: unknown;
  let shots = 0;
  for (const fact of facts) {
    const data = fact.data ?? {};
    if (fact.type === "call.requested") {
      if (data.capability?.name === "capture_screen") {
        shots += 1;
      }
      phase = describeCall(data.capability?.name, data.input?.url) ?? phase;
    } else if (fact.type === "content.completed" && data.kind === "result") {
      result = data.value;
    } else if (fact.type === "session.ended" && data.error) {
      return {
        error: data.error.message ?? "The agent stopped.",
        state: "failed",
      };
    } else if (fact.type === "turn.settled") {
      return { facts, outcome: data.outcome, result, state: "settled" };
    }
  }
  // A long exploration otherwise reads the same for minutes on end.
  return {
    phase:
      shots > 0
        ? `${phase} ${shots} screenshot${shots === 1 ? "" : "s"} so far`
        : phase,
    state: "running",
  };
};

/** Why a settled session didn't complete, from its end record. */
export const stoppedReason = (facts: Fact[], outcome: string | undefined) =>
  facts.find((f) => f.type === "session.ended" && f.data?.error)?.data?.error
    ?.message ?? `The agent stopped (${outcome}).`;

/** Where a capture stands, from its recorded events. */
export const captureState = (facts: Fact[]): CaptureState => {
  const at = sessionOutcome(facts);
  return at.state === "settled" ? settled(at.facts, at.outcome, at.result) : at;
};

/** A session's recorded events so far, without waiting for more. */
export const readFacts = async (sessionId: string): Promise<Fact[]> => {
  const res = await fetch(
    `${agentUrl()}/eve/v1/session/${encodeURIComponent(sessionId)}/stream?follow=false`,
    { headers: headers() }
  );
  if (!res.ok) {
    throw new Error(`The audit agent could not be read (${res.status}).`);
  }
  return parseFacts(await res.text());
};

/** Reads a capture's recorded events without waiting for more. */
export const readCapture = async (sessionId: string): Promise<CaptureState> =>
  captureState(await readFacts(sessionId));

/** Starts an agent session with a message and the shape its answer must take. */
export const startSession = async (input: {
  clientContext?: Record<string, unknown>;
  message: string;
  outputSchema: Record<string, unknown>;
}): Promise<string> => {
  const res = await fetch(`${agentUrl()}/eve/v1/session`, {
    body: JSON.stringify(input),
    headers: headers(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(
      `The audit agent refused the request (${res.status}): ${(await res.text()).slice(0, 200)}`
    );
  }
  const body = (await res.json()) as { sessionId?: string };
  if (!body.sessionId) {
    throw new Error("The audit agent returned no session.");
  }
  return body.sessionId;
};

/** Retires the agent session; its sandbox and browser go with it. */
export const endCapture = async (sessionId: string): Promise<void> => {
  await fetch(
    `${agentUrl()}/eve/v1/session/${encodeURIComponent(sessionId)}/end`,
    { body: "{}", headers: headers(), method: "POST" }
  ).catch(() => undefined);
};

const positive = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;

const confirmImage = async (
  image: ReviewImage
): Promise<ReviewImage | null> => {
  const width = positive(image.width);
  const height = positive(image.height);
  const url =
    typeof image.url === "string" ? await confirmAgentImage(image.url) : null;
  return url && width && height ? { height, url, width } : null;
};

/** The agent's screens as review screens, each picture confirmed in the store. */
export const storeScreens = async (
  screens: AgentScreen[]
): Promise<ReviewScreen[]> => {
  const stored = await Promise.all(
    screens
      .slice(0, MAX_AGENT_PAGES * 2)
      .map(async (s): Promise<ReviewScreen | null> => {
        const image = s?.image ? await confirmImage(s.image) : null;
        if (!image) {
          return null;
        }
        const styles = cleanPageStyles(await agentStyles(image.url));
        return {
          ...(styles ? { styles } : {}),
          id: newItemId(),
          image,
          marks: [],
          note: "",
          pins: [],
          sourceUrl: typeof s.sourceUrl === "string" ? s.sourceUrl : "",
          title: typeof s.title === "string" ? s.title.slice(0, 160) : "",
          viewport: s.viewport === "mobile" ? "mobile" : "desktop",
        };
      })
  );
  return stored.filter((s): s is ReviewScreen => s !== null);
};
