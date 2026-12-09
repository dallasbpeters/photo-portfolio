"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  type DraftInput,
  markPosted,
  notPostedYet,
  openedToPost,
  saveDraft,
} from "@/app/actions";
import { anglesFor, firstDraft } from "@/drafts/angles";
import { canPost, checksFor } from "@/drafts/checks";
import type { Draft, Profile } from "@/drafts/types";
import type { Story } from "@/stories/model";
import { DidItGoOut } from "./DidItGoOut";
import { LinkedInPreview } from "./LinkedInPreview";
import { PostEditor } from "./PostEditor";
import { SendToLinkedIn } from "./SendToLinkedIn";
import { SourcePanel } from "./SourcePanel";
import { SubstackPreview } from "./SubstackPreview";
import "./Desk.css";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";

/**
 * Where one story becomes a post: the source beside it, an angle, the
 * draft, its checks, how it reads on LinkedIn, and sending it. Posting
 * opens LinkedIn's own post box with the words in it, or Substack Notes
 * with them on the clipboard, so the author presses Post there; nothing
 * goes out on their behalf.
 */

const SAVE_AFTER_MS = 700;

/** Where a post goes. Each opens its own post box; the author posts there. */
type Where = "linkedin" | "substack";

const PLACES: Record<Where, { name: string; open: (text: string) => string }> =
  {
    linkedin: {
      name: "LinkedIn",
      open: (text) =>
        `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`,
    },
    // Substack has no link that fills a Note in: the words go on the
    // clipboard, and Notes opens with its box at the top.
    substack: { name: "Substack", open: () => "https://substack.com/notes" },
  };

const firstLine = (story: Story, angle: string) =>
  firstDraft(story, angle)
    .split("\n")
    .find((l) => l.trim()) ?? "";

/** Before a draft: each angle as a card, with the line it would open on. */
function AngleCards({
  onPick,
  story,
}: {
  onPick: (id: string) => void;
  story: Story;
}) {
  return (
    <section aria-label="Pick an angle" className="angles">
      <h2 className="heading">Pick an angle</h2>
      <p className="hint">Each writes a first draft you then make your own.</p>
      <div className="angles__list">
        {anglesFor(story).map((a) => (
          <button
            className="angle"
            key={a.id}
            onClick={() => onPick(a.id)}
            type="button"
          >
            <span className="angle__label">{a.label}</span>
            <span className="angle__use">{a.use}</span>
            <span className="angle__line">“{firstLine(story, a.id)}”</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** With a draft: the angles as the kit's tabs, to start again from another. */
function AngleTabs({
  angle,
  onPick,
  story,
}: {
  angle: string;
  onPick: (id: string) => void;
  story: Story;
}) {
  return (
    <nav aria-label="Angle" className="tabs-primary">
      {anglesFor(story).map((a) => (
        <button
          aria-current={angle === a.id ? "page" : undefined}
          className="tabs-primary__tab"
          key={a.id}
          onClick={() => angle !== a.id && onPick(a.id)}
          type="button"
        >
          {a.label}
        </button>
      ))}
    </nav>
  );
}

/** The draft as last saved, and saving it again shortly after each change. */
const useSavedDraft = (initial: Draft | null) => {
  const [draft, setDraft] = useState<Draft | null>(initial);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const store = (input: DraftInput) =>
    startSaving(async () => {
      try {
        const saved = await saveDraft(input);
        setError(null);
        // Typing went on while this was saved: keep the newer words.
        setDraft((now) => ({ ...saved, text: now?.text ?? saved.text }));
        if (!input.id) {
          window.history.replaceState(null, "", `/drafts/${saved.id}`);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Not saved");
      }
    });

  const change = (input: DraftInput, now = false) => {
    setDraft((was) => ({
      postError: was?.postError ?? null,
      postedAt: was?.postedAt ?? null,
      postOpenedAt: was?.postOpenedAt ?? null,
      postOpenedOn: was?.postOpenedOn ?? null,
      postUrl: was?.postUrl ?? null,
      scheduledFor: was?.scheduledFor ?? null,
      updatedAt: was?.updatedAt ?? new Date().toISOString(),
      ...input,
      id: input.id ?? was?.id ?? "",
      status: input.status ?? was?.status ?? "draft",
    }));
    if (timer.current) {
      window.clearTimeout(timer.current);
    }
    if (now || !input.id) {
      store(input);
      return;
    }
    timer.current = window.setTimeout(() => store(input), SAVE_AFTER_MS);
  };

  useEffect(
    () => () => {
      if (timer.current) {
        window.clearTimeout(timer.current);
      }
    },
    []
  );
  /** Drops a save waiting to happen: another one is about to replace it. */
  const cancelPending = () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  return { cancelPending, change, draft, error, saving, setDraft };
};

/** Sending: review, copy, post, and asking whether LinkedIn took it. */
function DraftActions({
  answerError,
  answering,
  asking,
  copied,
  onCopy,
  onNotYet,
  onPost,
  onPosted,
  onReview,
  openedAt,
  place,
  ready,
  status,
}: {
  answerError: string | null;
  answering: boolean;
  asking: Where | null;
  copied: boolean;
  onCopy: () => void;
  onNotYet: () => void;
  onPost: (where: Where) => void;
  onPosted: (url: string) => void;
  onReview: () => void;
  /** When they opened it to post, if not just now. */
  openedAt: string | null;
  /** The place being previewed: its Post button is the main one. */
  place: Where;
  ready: boolean;
  status: Draft["status"];
}) {
  return (
    <>
      {asking ? (
        <DidItGoOut
          busy={answering}
          error={answerError}
          onNotYet={onNotYet}
          onPosted={onPosted}
          opened={openedAt}
          where={asking}
        />
      ) : null}
      <div className="actions actions--end">
        {ready ? null : (
          <span className="hint">Fix the red checks to post.</span>
        )}
        {status === "posted" ? null : (
          <Button onClick={onReview} type="button" variant="teritiary">
            {status === "in-review" ? "Back to draft" : "Send for review"}
          </Button>
        )}
        <Button onClick={onCopy} type="button" variant="teritiary">
          {copied ? "Copied" : "Copy text"}
        </Button>
        <Button
          disabled={!ready}
          onClick={() => onPost("substack")}
          type="button"
          variant={place === "substack" ? "primary" : "teritiary"}
        >
          Post a Substack Note
        </Button>
        <Button
          disabled={!ready}
          onClick={() => onPost("linkedin")}
          type="button"
          variant={place === "linkedin" ? "primary" : "teritiary"}
        >
          Post to LinkedIn
        </Button>
      </div>
    </>
  );
}

function Writing({
  initial,
  profile,
  story,
}: {
  initial: Draft | null;
  profile: Profile;
  story: Story | null;
}) {
  const router = useRouter();
  const { cancelPending, change, draft, error, saving, setDraft } =
    useSavedDraft(initial);
  // Opened to post on an earlier visit and never answered: ask again.
  const [asking, setAsking] = useState<Where | null>(
    initial?.status === "posted" ? null : (initial?.postOpenedOn ?? null)
  );
  const [answering, setAnswering] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [place, setPlace] = useState<Where>("linkedin");
  const [copied, setCopied] = useState(false);
  const text = draft?.text ?? "";
  const title = story?.title ?? draft?.storyTitle ?? "";
  const checks = checksFor(text, { never: profile.never, sourceTitle: title });
  const input = (patch: Partial<DraftInput>): DraftInput => ({
    angle: draft?.angle ?? "seen",
    id: draft?.id || undefined,
    status: draft?.status ?? "draft",
    storyId: story?.id ?? draft?.storyId ?? "",
    storyTitle: title,
    text,
    ...patch,
  });
  const pick = (angle: string) => {
    if (!story) {
      return;
    }
    const edited = draft && draft.text !== firstDraft(story, draft.angle);
    if (
      edited &&
      // biome-ignore lint/suspicious/noAlert: a plain confirm before replacing typed words
      !window.confirm("Start again from this angle? Your edits are replaced.")
    ) {
      return;
    }
    change(input({ angle, text: firstDraft(story, angle) }), true);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      posthog.capture("draft_text_copied", { angle: draft?.angle });
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const post = async (where: Where) => {
    await copy();
    window.open(PLACES[where].open(text), "_blank", "noopener");
    posthog.capture("draft_post_opened", { angle: draft?.angle, where });
    setAsking(where);
    setAnswerError(null);
    if (draft?.id) {
      // Remembered, so the question is asked again if they leave first.
      openedToPost(draft.id, where).catch(() => undefined);
    }
  };
  const posted = async (url: string) => {
    if (!draft?.id) {
      return;
    }
    cancelPending();
    setAnswering(true);
    setAnswerError(null);
    try {
      setDraft(await markPosted(draft.id, url, text));
      setAsking(null);
      router.push("/published");
    } catch (e) {
      setAnswerError(e instanceof Error ? e.message : "That didn't save.");
    } finally {
      setAnswering(false);
    }
  };
  const notYet = () => {
    setAsking(null);
    if (draft?.id) {
      notPostedYet(draft.id).catch(() => undefined);
    }
  };
  const ready = canPost(checks);
  const savedLabel = saving ? "Saving…" : "Saved";
  const article = story
    ? { image: story.image, title: story.title, url: story.url }
    : null;
  const placeholder = `Pick an angle, and your first draft shows here as ${PLACES[place].name} will show it.`;
  const preview =
    place === "linkedin" ? (
      <LinkedInPreview
        article={article}
        name={profile.name}
        placeholder={placeholder}
        role={profile.role}
        text={text}
      />
    ) : (
      <SubstackPreview
        article={article}
        name={profile.name}
        placeholder={placeholder}
        text={text}
      />
    );
  return (
    <div className="desk__work">
      <div className="desk__write">
        {story && !draft ? <AngleCards onPick={pick} story={story} /> : null}
        {draft && !draft.id ? (
          <p className="hint">Writing a first draft…</p>
        ) : null}
        {draft?.id ? (
          <section aria-label="Your draft" className="draft">
            {story ? (
              <AngleTabs angle={draft.angle} onPick={pick} story={story} />
            ) : null}
            <div className="draft__head">
              <h2 className="heading">Your draft</h2>
              <span className="hint">
                {draft.status === "in-review" ? "In review · " : ""}
                {draft.status === "posted" ? "Posted · " : ""}
                {error ?? savedLabel}
              </span>
            </div>
            <PostEditor
              onChange={(next) => change(input({ text: next }))}
              text={text}
            />
            <ul aria-label="Checks" className="checks">
              {checks.map((c) => (
                <li className="check" data-level={c.level} key={c.id}>
                  {c.text}
                </li>
              ))}
            </ul>
            <SendToLinkedIn
              draft={draft}
              onSent={(saved) => {
                cancelPending();
                setDraft(saved);
                if (saved.status === "posted") {
                  router.push("/published");
                }
              }}
              ready={ready}
              text={text}
            />
            <DraftActions
              answerError={answerError}
              answering={answering}
              asking={asking}
              copied={copied}
              onCopy={copy}
              onNotYet={notYet}
              onPost={post}
              onPosted={(url) => void posted(url)}
              onReview={() =>
                change(
                  input({
                    status:
                      draft.status === "in-review" ? "draft" : "in-review",
                  }),
                  true
                )
              }
              openedAt={draft.postOpenedAt}
              place={place}
              ready={ready}
              status={draft.status}
            />
          </section>
        ) : null}
      </div>
      <div className="desk__preview">
        <nav aria-label="Preview on" className="tabs-primary">
          {(Object.keys(PLACES) as Where[]).map((where) => (
            <button
              aria-current={place === where ? "page" : undefined}
              className="tabs-primary__tab"
              key={where}
              onClick={() => setPlace(where)}
              type="button"
            >
              {PLACES[where].name}
            </button>
          ))}
        </nav>
        {preview}
      </div>
    </div>
  );
}

export function Desk({
  draft,
  profile,
  story,
}: {
  draft: Draft | null;
  profile: Profile;
  story: Story | null;
}) {
  if (!(story || draft)) {
    return (
      <main className="screen">
        <h1 className="title">The Desk</h1>
        <Alert>
          That story is no longer in the brief.{" "}
          <Link href="/wire">Back to the Wire</Link>
        </Alert>
      </main>
    );
  }
  return (
    <main className="screen desk">
      <div className="screen__head">
        <h1 className="title">The Desk</h1>
        <p className="lede">Nothing posts until you press Post, on LinkedIn.</p>
      </div>
      {story ? (
        <SourcePanel story={story} />
      ) : (
        <Alert>
          The story “{draft?.storyTitle}” has left today's brief. The draft is
          kept.
        </Alert>
      )}
      <Writing
        initial={draft}
        key={draft?.id ?? story?.id}
        profile={profile}
        story={story}
      />
    </main>
  );
}
