import { useState } from "react";
import { ANGLES, firstDraft } from "../drafts/angles";
import { canPost, checksFor } from "../drafts/checks";
import { type Draft, saveDraft, useDrafts, useProfile } from "../drafts/store";
import { go, hrefOf, type Route } from "../route";
import type { Story } from "../stories/model";
import type { Brief } from "../stories/source";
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

const shareUrl = (text: string) =>
  `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;

/** No story picked: the drafts in progress, or a way to the Wire. */
function DeskStart({ drafts }: { drafts: Draft[] }) {
  const open = drafts.filter((d) => d.status !== "posted");
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">The Desk</h1>
        <p className="lede">Where one story becomes a post.</p>
      </div>
      {open.length ? (
        <ul className="desk__drafts">
          {open.map((d) => (
            <li key={d.id}>
              <a
                className="desk__draft"
                href={hrefOf({ draftId: d.id, screen: "draft" })}
              >
                <strong>{d.storyTitle}</strong>
                <span className="hint">
                  {d.status === "in-review" ? "In review" : "Draft"} ·{" "}
                  {new Date(d.updatedAt).toLocaleDateString()}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="notice">
          No drafts yet. <a href="#/wire">Pick a story on the Wire</a> to start
          one.
        </p>
      )}
    </main>
  );
}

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

function Writing({ draft, story }: { draft: Draft | null; story: Story }) {
  const profile = useProfile();
  const [asking, setAsking] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = draft?.text ?? "";
  const checks = checksFor(text, {
    never: profile.never,
    sourceTitle: story.title,
  });
  const save = (patch: Partial<Draft>) => {
    const saved = saveDraft({
      angle: draft?.angle ?? "seen",
      id: draft?.id,
      status: draft?.status ?? "draft",
      storyId: story.id,
      storyTitle: story.title,
      text,
      ...patch,
    });
    if (!draft) {
      go({ draftId: saved.id, screen: "draft" });
    }
    return saved;
  };
  const pick = (angle: string) => {
    const edited = draft && draft.text !== firstDraft(story, draft.angle);
    if (
      edited &&
      // biome-ignore lint/suspicious/noAlert: a plain confirm before replacing typed words
      !window.confirm("Start again from this angle? Your edits are replaced.")
    ) {
      return;
    }
    save({ angle, text: firstDraft(story, angle) });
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
  return (
    <div className="desk__work">
      <Angles angle={draft?.angle ?? null} onPick={pick} />
      {draft ? (
        <section aria-label="Your draft" className="draft">
          <div className="draft__head">
            <h2 className="heading">Your draft</h2>
            <span className="hint">
              {draft.status === "in-review" ? "In review · " : ""}Saved{" "}
              {new Date(draft.updatedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <div className="draft__grid">
            <div className="draft__edit">
              <PostEditor
                onChange={(next) => save({ text: next })}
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
              name={profile.name}
              role={profile.role}
              text={text}
            />
          </div>
          {asking ? (
            <div className="notice desk__asked" role="status">
              <span>
                LinkedIn opened with your post in it (it's on your clipboard
                too). Did it go out?
              </span>
              <div className="actions">
                <button
                  className="button button--primary"
                  onClick={() => {
                    save({
                      postedAt: new Date().toISOString(),
                      status: "posted",
                    });
                    setAsking(false);
                    go({ screen: "published" });
                  }}
                  type="button"
                >
                  Yes, it's posted
                </button>
                <button
                  className="button button--quiet"
                  onClick={() => setAsking(false)}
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
            <button
              className="button"
              onClick={() =>
                save({
                  status: draft.status === "in-review" ? "draft" : "in-review",
                })
              }
              type="button"
            >
              {draft.status === "in-review"
                ? "Back to draft"
                : "Send for review"}
            </button>
            <button className="button" onClick={copy} type="button">
              {copied ? "Copied" : "Copy text"}
            </button>
            <button
              className="button button--primary"
              disabled={!ready}
              onClick={post}
              type="button"
            >
              Post to LinkedIn
            </button>
          </div>
        </section>
      ) : (
        <p className="notice">
          Pick an angle and a first draft is written for you to edit.
        </p>
      )}
    </div>
  );
}

export function Desk({
  brief,
  route,
}: {
  brief: Brief;
  route: Extract<Route, { screen: "desk" | "draft" }>;
}) {
  const drafts = useDrafts();
  const draft =
    route.screen === "draft"
      ? (drafts.find((d) => d.id === route.draftId) ?? null)
      : (drafts.find(
          (d) => d.storyId === route.storyId && d.status !== "posted"
        ) ?? null);
  const storyId =
    draft?.storyId ?? (route.screen === "desk" ? route.storyId : null);
  if (!storyId) {
    return <DeskStart drafts={drafts} />;
  }
  const story = brief.stories.find((s) => s.id === storyId);
  if (!story) {
    return (
      <main className="screen">
        <h1 className="title">The Desk</h1>
        <p className="notice">
          {brief.loading
            ? "Loading the story…"
            : "That story is no longer in the brief."}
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
        <SourcePanel story={story} />
        <Writing draft={draft} key={draft?.id ?? story.id} story={story} />
      </div>
    </main>
  );
}
