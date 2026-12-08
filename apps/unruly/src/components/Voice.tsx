"use client";
import { useEffect, useRef, useState } from "react";
import { saveProfile } from "@/app/actions";
import type { Profile } from "@/drafts/types";
import "./Pages.css";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import { Select } from "@/components/kit/Select";
import { MyFeeds } from "./MyFeeds";
import { PastPosts } from "./PastPosts";

/**
 * First run for each person, editable later: who they are, what their
 * brief covers, how they write, what never goes in a post, and when the
 * brief arrives. Saved a moment after each change.
 */

const SAVE_AFTER_MS = 600;

/** The profile as shown, and its changes saved together once typing stops. */
const useProfileEdits = (initial: Profile) => {
  const [profile, setProfile] = useState(initial);
  const [state, setState] = useState<"saved" | "saving" | "failed">("saved");
  const pending = useRef<Partial<Profile>>({});
  const timer = useRef<number | null>(null);
  const flush = async () => {
    const patch = pending.current;
    pending.current = {};
    setState("saving");
    try {
      await saveProfile(patch);
      setState("saved");
    } catch {
      setState("failed");
    }
  };
  const update = (patch: Partial<Profile>) => {
    setProfile((was) => ({ ...was, ...patch }));
    pending.current = { ...pending.current, ...patch };
    if (timer.current) {
      window.clearTimeout(timer.current);
    }
    timer.current = window.setTimeout(() => {
      flush().catch(() => setState("failed"));
    }, SAVE_AFTER_MS);
  };
  useEffect(
    () => () => {
      if (timer.current) {
        window.clearTimeout(timer.current);
      }
    },
    []
  );
  return { profile, state, update };
};

const STATE_LABEL = {
  failed: "Not saved. Try again.",
  saved: "Saved",
  saving: "Saving…",
};

const TOPICS = [
  "Robotics and automation",
  "Warehousing",
  "Manufacturing",
  "AI policy",
  "Supply chain",
  "Safety standards",
];

function Words({
  label,
  onChange,
  words,
}: {
  label: string;
  onChange: (words: string[]) => void;
  words: string[];
}) {
  const [added, setAdded] = useState("");
  const add = () => {
    const word = added.trim();
    if (word && !words.includes(word)) {
      onChange([...words, word]);
    }
    setAdded("");
  };
  return (
    <div className="words">
      <ul aria-label={label} className="words__list">
        {words.map((word) => (
          <li className="words__item" key={word}>
            {word}
            <Button
              aria-label={`Remove ${word}`}
              className="words__remove"
              onClick={() => onChange(words.filter((w) => w !== word))}
              size="small"
              variant="teritiary"
            >
              ×
            </Button>
          </li>
        ))}
      </ul>
      <div className="actions">
        <input
          aria-label={`New ${label.toLowerCase()}`}
          className="input input-primary words__input"
          onChange={(e) => setAdded(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add a word or name"
          value={added}
        />
        <Button
          disabled={!added.trim()}
          onClick={add}
          type="button"
          variant="teritiary"
        >
          Add
        </Button>
      </div>
    </div>
  );
}

export function Voice({ profile: initial }: { profile: Profile }) {
  const { profile, state, update } = useProfileEdits(initial);
  return (
    <main className="screen screen--form">
      <div className="screen__head">
        <h1 className="title">My Voice</h1>
        <p className="lede">
          Set this up once. Drafts are written for you and checked against it.
        </p>
        <p aria-live="polite" className="hint">
          {STATE_LABEL[state]}
        </p>
      </div>
      <Card title="You">
        <div className="panel__row">
          <label className="field">
            Name
            <input
              className="input input-primary"
              onChange={(e) => update({ name: e.target.value })}
              value={profile.name}
            />
          </label>
          <label className="field">
            Role
            <input
              className="input input-primary"
              onChange={(e) => update({ role: e.target.value })}
              value={profile.role}
            />
          </label>
        </div>
        <p className="hint">
          Posting opens LinkedIn's own post box with your words in it, so no
          LinkedIn connection is needed yet.
        </p>
      </Card>
      <Card title="Topics">
        <p className="hint">What your morning brief covers.</p>
        <div className="topics">
          {TOPICS.map((topic) => (
            <label className="checkbox-primary" key={topic}>
              <input
                checked={profile.topics.includes(topic)}
                onChange={(e) =>
                  update({
                    topics: e.target.checked
                      ? [...profile.topics, topic]
                      : profile.topics.filter((t) => t !== topic),
                  })
                }
                type="checkbox"
              />
              {topic}
            </label>
          ))}
        </div>
      </Card>
      <Card title="Your news feeds">
        <p className="hint">
          Stories from these show on your Wire, beside the company's. Only you
          see them. Search for newsletters and news sites, and add one with a
          click.
        </p>
        <MyFeeds
          feeds={profile.feeds}
          onChange={(feeds) => update({ feeds })}
          topics={profile.topics}
        />
      </Card>
      <Card title="How you write">
        <p className="hint">
          Add three to five of your past LinkedIn posts, one at a time, so
          drafts sound like you.
        </p>
        <PastPosts
          onChange={(voiceSamples) => update({ voiceSamples })}
          value={profile.voiceSamples}
        />
      </Card>
      <Card title="Never in a post">
        <p className="hint">
          Customer names, products not yet announced, prices. A draft with any
          of these can't be posted.
        </p>
        <Words
          label="Never in a post"
          onChange={(never) => update({ never })}
          words={profile.never}
        />
      </Card>
      <Card title="Delivery">
        <div className="panel__row">
          <div className="field">
            <span>Send my brief by</span>
            <Select
              label="Send my brief by"
              onChange={(delivery) => update({ delivery })}
              options={[
                { label: "Email", value: "email" },
                { label: "Slack", value: "slack" },
                { label: "The app only", value: "app" },
              ]}
              value={profile.delivery}
            />
          </div>
          <label className="field">
            At
            <input
              className="input input-primary"
              onChange={(e) => update({ deliveryTime: e.target.value })}
              type="time"
              value={profile.deliveryTime}
            />
          </label>
        </div>
      </Card>
    </main>
  );
}
