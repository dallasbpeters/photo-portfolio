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
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";

/**
 * Where one story becomes a post: the source beside it, an angle, the
 * draft, its checks, how it reads on LinkedIn, and sending it. Posting
 * opens LinkedIn's own post box with the words in it, so the author
 * presses Post there; nothing goes out on their behalf.
 */

const SAVE_AFTER_MS = 700;

const shareUrl = (text: string) =>
  `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;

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
        {ANGLES.map((a) => (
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
}: {
  angle: string;
  onPick: (id: string) => void;
}) {
  return (
    <nav aria-label="Angle" className="tabs-primary">
      {ANGLES.map((a) => (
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
        <Alert title="Did it go out?">
          <p>
            LinkedIn opened with your post in it (it's on your clipboard too).
          </p>
          <div className="actions">
            <Button onClick={onPosted} type="button" variant="primary">
              Yes, it's posted
            </Button>
            <Button onClick={onNotYet} type="button" variant="teritiary">
              Not yet
            </Button>
          </div>
        </Alert>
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
          onClick={onPost}
          type="button"
          variant="primary"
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
  const preview = (
    <LinkedInPreview
      article={
        story
          ? { image: story.image, title: story.title, url: story.url }
          : null
      }
      name={profile.name}
      placeholder="Pick an angle, and your first draft shows here as LinkedIn will show it."
      role={profile.role}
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
            {story ? <AngleTabs angle={draft.angle} onPick={pick} /> : null}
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
                    status:
                      draft.status === "in-review" ? "draft" : "in-review",
                  }),
                  true
                )
              }
              ready={ready}
              status={draft.status}
            />
          </section>
        ) : null}
      </div>
      <div className="desk__preview">{preview}</div>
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
