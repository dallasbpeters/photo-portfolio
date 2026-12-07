"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { type DraftInput, saveDraft } from "@/app/actions";
import { ANGLES, firstDraft } from "@/drafts/angles";
import { canPost, checksFor } from "@/drafts/checks";
import type { Draft, Profile } from "@/drafts/types";
import type { Story } from "@/stories/model";
import { LinkedInPreview } from "./LinkedInPreview";
import { PostEditor } from "./PostEditor";
import { SourcePanel } from "./SourcePanel";
import "./Desk.css";

/**
 * Where one story becomes a post: the source beside it, an angle, the
 * draft, its checks, how it reads on LinkedIn, and sending it. Posting
 * opens LinkedIn's own post box with the words in it, so the author
 * presses Post there; nothing goes out on their behalf.
 */

const SAVE_AFTER_MS = 700;

const shareUrl = (text: string) =>
  `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;

function Angles({
  angle,
  onPick,
}: {
  angle: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <fieldset className="angles">
      <legend className="heading">Pick an angle</legend>
      {ANGLES.map((a) => (
        <label className="angle" key={a.id}>
          <input
            checked={angle === a.id}
            name="angle"
            onChange={() => onPick(a.id)}
            type="radio"
            value={a.id}
          />
          <span className="angle__label">{a.label}</span>
          <span className="angle__use">{a.use}</span>
        </label>
      ))}
    </fieldset>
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
      postedAt: was?.postedAt ?? null,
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
  return { change, draft, error, saving };
};

/** Sending: review, copy, post, and asking whether LinkedIn took it. */
function DraftActions({
  asking,
  copied,
  onCopy,
  onNotYet,
  onPost,
  onPosted,
  onReview,
  ready,
  status,
}: {
  asking: boolean;
  copied: boolean;
  onCopy: () => void;
  onNotYet: () => void;
  onPost: () => void;
  onPosted: () => void;
  onReview: () => void;
  ready: boolean;
  status: Draft["status"];
}) {
  return (
    <>
      {asking ? (
        <div className="notice desk__asked" role="status">
          <span>
            LinkedIn opened with your post in it (it's on your clipboard too).
            Did it go out?
          </span>
          <div className="actions">
            <button
              className="button button-primary"
              onClick={onPosted}
              type="button"
            >
              Yes, it's posted
            </button>
            <button
              className="button button-teritiary"
              onClick={onNotYet}
              type="button"
            >
              Not yet
            </button>
          </div>
        </div>
      ) : null}
      <div className="actions actions--end">
        {ready ? null : (
          <span className="hint">Fix the red checks to post.</span>
        )}
        {status === "posted" ? null : (
          <button
            className="button button-teritiary"
            onClick={onReview}
            type="button"
          >
            {status === "in-review" ? "Back to draft" : "Send for review"}
          </button>
        )}
        <button
          className="button button-teritiary"
          onClick={onCopy}
          type="button"
        >
          {copied ? "Copied" : "Copy text"}
        </button>
        <button
          className="button button-primary"
          disabled={!ready}
          onClick={onPost}
          type="button"
        >
          Post to LinkedIn
        </button>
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
  const { change, draft, error, saving } = useSavedDraft(initial);
  const [asking, setAsking] = useState(false);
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
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const post = async () => {
    await copy();
    window.open(shareUrl(text), "_blank", "noopener");
    setAsking(true);
  };
  const ready = canPost(checks);
  const savedLabel = saving ? "Saving…" : "Saved";
  return (
    <div className="desk__work">
      {story ? <Angles angle={draft?.angle ?? null} onPick={pick} /> : null}
      {draft && !draft.id ? (
        <p className="hint">Writing a first draft…</p>
      ) : null}
      {draft?.id ? (
        <section aria-label="Your draft" className="draft">
          <div className="draft__head">
            <h2 className="heading">Your draft</h2>
            <span className="hint">
              {draft.status === "in-review" ? "In review · " : ""}
              {draft.status === "posted" ? "Posted · " : ""}
              {error ?? savedLabel}
            </span>
          </div>
          <div className="draft__grid">
            <div className="draft__edit">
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
            </div>
            <LinkedInPreview
              article={
                story
                  ? { image: story.image, title: story.title, url: story.url }
                  : null
              }
              name={profile.name}
              role={profile.role}
              text={text}
            />
          </div>
          <DraftActions
            asking={asking}
            copied={copied}
            onCopy={copy}
            onNotYet={() => setAsking(false)}
            onPost={post}
            onPosted={() => {
              change(input({ status: "posted" }), true);
              setAsking(false);
              router.push("/published");
            }}
            onReview={() =>
              change(
                input({
                  status: draft.status === "in-review" ? "draft" : "in-review",
                }),
                true
              )
            }
            ready={ready}
            status={draft.status}
          />
        </section>
      ) : null}
      {draft ? null : (
        <p className="notice">
          Pick an angle and a first draft is written for you to edit.
        </p>
      )}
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
        <p className="notice">
          That story is no longer in the brief.{" "}
          <Link href="/wire">Back to the Wire</Link>
        </p>
      </main>
    );
  }
  return (
    <main className="screen desk">
      <div className="screen__head">
        <h1 className="title">The Desk</h1>
        <p className="lede">
          Check the source, pick an angle, and make the draft sound like you.
          Nothing posts until you press Post.
        </p>
      </div>
      <div className="desk__layout">
        {story ? (
          <SourcePanel story={story} />
        ) : (
          <aside className="source">
            <p className="hint">
              The story “{draft?.storyTitle}” has left today's brief. The draft
              is kept.
            </p>
          </aside>
        )}
        <Writing
          initial={draft}
          key={draft?.id ?? story?.id}
          profile={profile}
          story={story}
        />
      </div>
    </main>
  );
}
