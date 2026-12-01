import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { newItemId } from "../../../config/proposal.js";
import {
  DEFAULT_REVIEW_DOC,
  type ReviewScreen,
} from "../../../config/review.js";
import {
  mergeAudit,
  mergeFlowAudit,
  type UxAudit,
} from "../../../config/reviewAudit.js";
import { gapBrief } from "../../../config/reviewBrief.js";
import {
  mergeChecks,
  type ReferenceCheck,
} from "../../../config/reviewChecks.js";
import { withoutAudit } from "../../../config/reviewRedo.js";
import { AUDIT_TOPICS, type AuditTopic } from "../../../config/reviewTopics.js";
import { type ReviewRecord, reviewsApi } from "../../services/reviewService";
import { useConfirm } from "./ConfirmProvider";

export type AuditPhase = "idle" | "capturing" | "exploring" | "auditing";

const HAS_SCHEME = /^https?:\/\//i;
const VIEWPORTS = ["desktop", "mobile"] as const;
/** How often the editor asks the agent how a capture is going. */
const POLL_MS = 5000;
/** A capture still running after this long is given up on. */
const CAPTURE_LIMIT_MS = 45 * 60 * 1000;

/** Pages the sign-in agent captures, each at two widths. */
const AGENT_PAGES = 12;
/**
 * Pages for a capture with a brief: its flows are walked step by step, at
 * desktop width only past each area's first screen (api/_lib/reviewAgent.ts).
 */
const BRIEF_AGENT_PAGES = 15;
const TRAILING_HYPHENS = /-+$/;

const two = (n: number) => String(n).padStart(2, "0");

/** A scan's time, for the new review's address and title. */
const scanStamp = (at: Date) => ({
  label: `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}`,
  slug: `${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}`,
});

/** false: add to the audit; true: replace it; "flow": pins on these screens only. */
type AuditMode = boolean | "flow";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * The deep audit: the main audit (whole review, then each screen) and one
 * pass per topic (config/reviewTopics.ts), all at once, each its own
 * request. A topic that fails is named, and the rest are kept.
 */
export const deepAudit = async (input: {
  brief: string;
  screens: ReviewScreen[];
  title: string;
}): Promise<{ audit: UxAudit; missed: string[] }> => {
  const [main, coverage, ...topics] = await Promise.allSettled([
    reviewsApi.audit(input),
    input.brief
      ? reviewsApi.auditCoverage(input)
      : Promise.resolve({ coverage: [] }),
    ...AUDIT_TOPICS.map((t) =>
      reviewsApi.auditTopic({ ...input, topic: t.key })
    ),
  ]);
  if (main.status === "rejected") {
    throw main.reason;
  }
  const missed: string[] = [];
  const found: AuditTopic[] = [];
  for (const [i, result] of topics.entries()) {
    if (result.status === "fulfilled" && result.value.topic) {
      found.push(result.value.topic);
    } else {
      missed.push(AUDIT_TOPICS[i]?.title ?? "a topic");
    }
  }
  if (coverage.status === "rejected") {
    missed.push("brief coverage");
  }
  return {
    audit: {
      ...main.value.audit,
      coverage: coverage.status === "fulfilled" ? coverage.value.coverage : [],
      topics: found,
    },
    missed,
  };
};

const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

/**
 * Running a UX audit from the review editor.
 *
 * The audit reads the screens that have pictures. A review with none yet
 * asks for an address and captures it at desktop and phone width first, so
 * the audit always arrives with reference screenshots to pin and mark up.
 *
 * Every write goes through `setDraft` with the draft as it is when the reply
 * lands: an audit takes minutes, and edits made meanwhile are kept.
 */
export function useReviewAudit({
  latest,
  setDraft,
}: {
  latest: RefObject<ReviewRecord>;
  setDraft: Dispatch<SetStateAction<ReviewRecord>>;
}) {
  const { confirm, prompt } = useConfirm();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<AuditPhase>("idle");
  // The agent's latest step during a login capture, for the button label.
  const [agentStatus, setAgentStatus] = useState("");
  // Bumped after an audit so the summary editor, which reads its value only
  // when it mounts, opens again on the merged text.
  const [auditKey, setAuditKey] = useState(0);
  // The agent capture under way, so Stop can let it go.
  const agentRun = useRef<{ session: string; stopped: boolean } | null>(null);

  /** Stops the agent capture: it ends on the agent, and the wait ends here. */
  const stopCapture = () => {
    const { current } = agentRun;
    if (!current) {
      return;
    }
    current.stopped = true;
    setAgentStatus("Stopping…");
    void reviewsApi.stopCapture(current.session);
  };

  const captureReferences = async (): Promise<ReviewScreen[] | null> => {
    const answer = await prompt({
      confirmLabel: "Capture and audit",
      defaultValue:
        latest.current.doc.screens.find((s) => s.sourceUrl)?.sourceUrl ??
        "https://",
      placeholder: "https://example.com",
      title: "Which page should the audit capture?",
    });
    const typed = answer?.trim() ?? "";
    if (!typed || typed === "https://") {
      return null;
    }
    const url = HAS_SCHEME.test(typed) ? typed : `https://${typed}`;
    setPhase("capturing");
    const { slug } = latest.current;
    const shots = await Promise.all(
      VIEWPORTS.map(async (viewport): Promise<ReviewScreen> => {
        const { image } = await reviewsApi.capture({ slug, url, viewport });
        return {
          id: newItemId(),
          image,
          marks: [],
          note: "",
          pins: [],
          sourceUrl: url,
          title: `${hostOf(url)} — ${viewport}`,
          viewport,
        };
      })
    );
    setDraft((d) => ({
      ...d,
      doc: { ...d.doc, screens: [...d.doc.screens, ...shots] },
    }));
    return shots;
  };

  /** The app's address and its sign-in page, asked for in turn. */
  const askWhere = async (gaps?: {
    description: string;
    title?: string;
  }): Promise<{ loginUrl: string; url: string } | null> => {
    const answer = await prompt({
      confirmLabel: "Capture and audit",
      defaultValue:
        (gaps &&
          latest.current.doc.screens.find((s) => s.sourceUrl)?.sourceUrl) ||
        "https://",
      description:
        gaps?.description ??
        `The agent signs in with the stored test account, explores the app up to ${AGENT_PAGES} pages deep into its sections, and screenshots each at desktop and phone width. It looks but never changes anything. The result is saved as a new review; this one is left as it is. This takes several minutes.`,
      placeholder: "https://app.example.com",
      title: gaps?.title ?? "Which app should the agent sign in to?",
    });
    const typed = answer?.trim() ?? "";
    if (!typed || typed === "https://") {
      return null;
    }
    const url = HAS_SCHEME.test(typed) ? typed : `https://${typed}`;
    const signIn = await prompt({
      confirmLabel: "Start",
      defaultValue: url,
      description:
        "The test account's password is only ever typed on this site. Leave it as the app's address if the app shows its sign-in page there.",
      placeholder: "https://app.example.com/login",
      title: "Where is the sign-in page?",
    });
    const signInTyped = signIn?.trim() ?? "";
    if (!signInTyped) {
      return null;
    }
    const loginUrl = HAS_SCHEME.test(signInTyped)
      ? signInTyped
      : `https://${signInTyped}`;
    return { loginUrl, url };
  };

  /**
   * The eve audit agent signs in with the stored test account, finds the key
   * pages and screenshots each at desktop and phone width. Its screens join
   * the review, then the audit runs on them as it does on any capture.
   */
  const captureBehindLogin = async (gaps?: {
    brief: string;
    description: string;
    /** One flow only: the goal, in the designer's words. */
    flow?: string;
    title?: string;
  }): Promise<{
    checks: ReferenceCheck[];
    screens: ReviewScreen[];
  } | null> => {
    const where = await askWhere(gaps);
    if (!where) {
      return null;
    }
    const { loginUrl, url } = where;
    const { slug } = latest.current;
    setPhase("exploring");
    setAgentStatus("Starting the browser…");
    const brief = gaps?.brief ?? latest.current.doc.brief;
    const { session } = await reviewsApi.captureWithLogin({
      brief: gaps?.flow ? "" : brief,
      flow: gaps?.flow,
      loginUrl,
      // A brief names areas that must be reached: the agent gets its most.
      pages: brief || gaps?.flow ? BRIEF_AGENT_PAGES : AGENT_PAGES,
      slug,
      url,
    });
    const startedAt = Date.now();
    const run: { session: string; stopped: boolean } = {
      session,
      stopped: false,
    };
    agentRun.current = run;
    // One check at a time: each waits, asks, and either finishes or schedules
    // the next, so a slow answer never overlaps the one after it.
    const poll = async (): Promise<{
      checks: ReferenceCheck[];
      screens: ReviewScreen[];
    }> => {
      if (Date.now() - startedAt > CAPTURE_LIMIT_MS) {
        throw new Error("The capture took longer than 45 minutes.");
      }
      await wait(POLL_MS);
      if (run.stopped) {
        throw new Error("Capture stopped.");
      }
      const status = await reviewsApi.captureStatus(session, slug);
      if (status.state === "running") {
        const minutes = Math.floor((Date.now() - startedAt) / 60_000);
        setAgentStatus(
          minutes > 0 ? `${status.phase} · ${minutes} min` : status.phase
        );
        return poll();
      }
      if (status.state === "failed") {
        throw new Error(status.error);
      }
      if (status.screens.length === 0) {
        throw new Error(status.note || "The agent captured no screens.");
      }
      return status;
    };
    try {
      return await poll();
    } finally {
      agentRun.current = null;
    }
  };

  /** Audits the screens; with `replace`, the last audit's work goes first. */
  const auditThese = async (screens: ReviewScreen[], mode: AuditMode) => {
    setPhase("auditing");
    const flow = mode === "flow";
    const { audit, missed } = await deepAudit({
      // A flow is judged on its own screens, not against the whole brief.
      brief: flow ? "" : latest.current.doc.brief,
      screens,
      title: latest.current.title,
    });
    if (missed.length > 0) {
      toast.warning(
        `Not covered this time: ${missed.join(", ")}. Redo to try again.`
      );
    }
    // Taken out only now the new one is back, so a failed run loses nothing.
    setDraft((d) => ({
      ...d,
      doc: flow
        ? mergeFlowAudit(d.doc, audit)
        : mergeAudit(mode ? withoutAudit(d.doc).doc : d.doc, audit),
    }));
    setAuditKey((k) => k + 1);
    const placed = audit.findings.filter((f) => f.screenId !== null).length;
    toast.success(
      placed > 0
        ? `Audit added (${placed} ${placed === 1 ? "pin" : "pins"} placed)`
        : "Audit added to review"
    );
  };

  const auditScreens = async (
    capture: () => Promise<ReviewScreen[] | null>,
    mode: AuditMode = false
  ) => {
    try {
      const screens = await capture();
      if (!screens) {
        return;
      }
      await auditThese(screens, mode);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not run the UX audit"
      );
    } finally {
      setPhase("idle");
      setAgentStatus("");
    }
  };

  const runAudit = async () => {
    const withPictures = latest.current.doc.screens.filter((s) => s.image);
    await auditScreens(async () =>
      withPictures.length > 0 ? withPictures : await captureReferences()
    );
  };

  /**
   * The audit again, from scratch: its findings, sections, pins and summary
   * are replaced by a new run over the same screens. Notes written by hand
   * stay (config/reviewRedo.ts).
   */
  const redoAudit = async () => {
    const screens = latest.current.doc.screens.filter((s) => s.image);
    if (screens.length === 0) {
      toast.error("Add a screen with a picture first");
      return;
    }
    const { legacyPins } = withoutAudit(latest.current.doc);
    const ok = await confirm({
      confirmLabel: "Redo audit",
      description: legacyPins
        ? "The audit's sections are replaced. This review's audit ran before audit pins were marked, so its old pins stay: delete any you don't want."
        : "The audit's findings, sections, pins and summary are replaced by a new run. Notes and text you wrote yourself stay.",
      title: `Run the audit again on ${screens.length} screen${screens.length === 1 ? "" : "s"}?`,
    });
    if (ok) {
      await auditScreens(() => Promise.resolve(screens), true);
    }
  };

  /**
   * Goes back for what the brief coverage marks partly covered or missing:
   * the agent is sent for those items only, its screens join this review,
   * and the audit is run again over every screen so the coverage, topics
   * and pins all agree with the new set.
   */
  const captureGaps = async () => {
    const { doc } = latest.current;
    const open = doc.briefCoverage.filter((c) => c.status !== "covered");
    if (open.length === 0) {
      return;
    }
    const have = doc.screens.filter((s) => s.image);
    await auditScreens(async () => {
      const captured = await captureBehindLogin({
        brief: gapBrief(
          doc.brief,
          open,
          have.map((s) => s.title)
        ),
        description: `The agent signs in with the stored test account and goes only after the ${open.length} items still open in the brief coverage. Its screens are added to this review, then the whole audit runs again. Items that are not screens (a deliverable, another company's brand) stay open. This takes 15–30 minutes.`,
      });
      if (!captured) {
        return null;
      }
      setDraft((d) => ({
        ...d,
        doc: { ...d.doc, screens: [...d.doc.screens, ...captured.screens] },
      }));
      return [...have, ...captured.screens];
    }, true);
  };

  /**
   * One flow, into this review: the designer names a start page and what to
   * do there ("Begin Reviewer Response on GLM-trial"), the agent signs in and
   * captures that flow's steps only, they are added at the end of this
   * review, and the audit pins findings on those screens alone. The rest of
   * the review (its summary, sections, coverage, notes) is left as it is.
   */
  const runFlowReview = async () => {
    const goal = await prompt({
      confirmLabel: "Next",
      defaultValue: "",
      description:
        "Say what a user does, start to finish. The agent follows only that flow and captures each step.",
      placeholder: "Begin a Reviewer Response on the GLM-trial manuscript",
      title: "Which flow should it review?",
    });
    const flow = goal?.trim() ?? "";
    if (!flow) {
      return;
    }
    await auditScreens(async () => {
      const captured = await captureBehindLogin({
        brief: "",
        description:
          "Where the flow starts: the page a user is on before the first step. The agent signs in with the stored test account, follows the flow, and its screens are added to the end of this review. This takes 5–15 minutes.",
        flow,
        title: "Where does the flow start?",
      });
      if (!captured) {
        return null;
      }
      if (captured.screens.length === 0) {
        throw new Error("The agent captured no screens for that flow.");
      }
      setDraft((d) => ({
        ...d,
        doc: { ...d.doc, screens: [...d.doc.screens, ...captured.screens] },
      }));
      return captured.screens;
    }, "flow");
  };

  /**
   * The agent's capture, validated and audited, saved as a new review: the
   * review open in the editor is not touched, so a scan can be run again and
   * compared rather than piling onto the last one. Same client and brand.
   */
  const runLoginAudit = async () => {
    try {
      const captured = await captureBehindLogin();
      if (!captured) {
        return;
      }
      const source = latest.current;
      let doc = mergeChecks(
        // The scan keeps the brief, so it can be audited again against it.
        {
          ...DEFAULT_REVIEW_DOC,
          brief: source.doc.brief,
          screens: captured.screens,
        },
        captured.checks
      );
      setPhase("auditing");
      let audited = true;
      try {
        const { audit } = await deepAudit({
          brief: source.doc.brief,
          screens: captured.screens,
          title: source.title,
        });
        doc = mergeAudit(doc, audit);
      } catch {
        // The screens and checks are still worth keeping.
        audited = false;
      }
      const stamp = scanStamp(new Date());
      const created = await reviewsApi.create({
        brandKitId: source.brandKitId,
        clientEmail: source.clientEmail,
        clientName: source.clientName,
        doc,
        slug: `${source.slug.slice(0, 40).replace(TRAILING_HYPHENS, "")}-scan-${stamp.slug}`,
        status: "draft",
        title: `${source.title} — app scan ${stamp.label}`.slice(0, 160),
      });
      // Opened straight away: a toast alone was easy to miss after a long
      // wait, and the scan looked like it had produced nothing.
      const back = `/admin/reviews/${encodeURIComponent(source.slug)}`;
      navigate(`/admin/reviews/${encodeURIComponent(created.slug)}`);
      toast.success(
        `${audited ? "App scan done" : "App scan done, but the audit failed: run it here"}. This is a new review with ${captured.screens.length} screens; “${source.title}” is unchanged.`,
        {
          action: { label: "Back", onClick: () => navigate(back) },
          duration: 20_000,
        }
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not run the app scan"
      );
    } finally {
      setPhase("idle");
      setAgentStatus("");
    }
  };

  return {
    agentStatus,
    auditKey,
    captureGaps,
    phase,
    redoAudit,
    runAudit,
    runFlowReview,
    runLoginAudit,
    stopCapture,
  };
}

export const AUDIT_LABELS: Record<AuditPhase, string> = {
  auditing: "Deep audit… (3–5 min)",
  capturing: "Capturing screens…",
  exploring: "Agent at work…",
  idle: "Run UX audit",
};
