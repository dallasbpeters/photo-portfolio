"use client";
import { useId, useState, useTransition } from "react";
import { checkMyFeed } from "@/app/actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { FeedFinder } from "./FeedFinder";

/**
 * The person's own news feeds, on top of the company's stories: each a row
 * they can remove, a search to find more (FeedFinder), and a box to add one
 * by its address. A feed is read before it is added, so one that sends
 * nothing never joins the list.
 */

const MAX_FEEDS = 20;

const WWW = /^www\./;

const shown = (address: string) => {
  try {
    const url = new URL(address);
    return `${url.hostname.replace(WWW, "")}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return address;
  }
};

export function MyFeeds({
  feeds,
  onChange,
  topics,
}: {
  feeds: string[];
  onChange: (feeds: string[]) => void;
  /** The person's topics, offered as searches. */
  topics: string[];
}) {
  const id = useId();
  const [address, setAddress] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, start] = useTransition();

  /** Reads the feed, then adds it. `fromBox` clears the address box. */
  const addFeed = (feed: string, name: string | null, fromBox: boolean) =>
    start(async () => {
      const clean = feed.trim();
      if (feeds.includes(clean)) {
        setNote({ ok: false, text: "That feed is on your list already." });
        return;
      }
      if (feeds.length >= MAX_FEEDS) {
        setNote({
          ok: false,
          text: `You have ${MAX_FEEDS} feeds, the most there can be. Remove one to add another.`,
        });
        return;
      }
      const check = await checkMyFeed(clean);
      if (check.problem) {
        setNote({
          ok: false,
          text: name ? `${name}: ${check.problem}` : check.problem,
        });
        return;
      }
      onChange([...feeds, clean]);
      if (fromBox) {
        setAddress("");
      }
      setNote({
        ok: true,
        text: `Added ${name ?? check.name ?? shown(clean)}: ${check.count} stories. They show on your Wire, under Your feeds.`,
      });
    });

  const add = () => addFeed(address, null, true);

  return (
    <div className="form">
      {feeds.length ? (
        <ul aria-label="Your feeds" className="feeds">
          {feeds.map((feed) => (
            <li className="feeds__item" key={feed}>
              <span className="feeds__address">{shown(feed)}</span>
              <Button
                aria-label={`Remove ${shown(feed)}`}
                onClick={() => {
                  onChange(feeds.filter((f) => f !== feed));
                  setNote(null);
                }}
                size="small"
                variant="teritiary"
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No feeds of your own yet.</p>
      )}
      <FeedFinder
        adding={checking}
        feeds={feeds}
        onAdd={(feed, name) => addFeed(feed, name, false)}
        topics={topics}
      />
      {note ? (
        <Alert title={note.text} variant={note.ok ? "primary" : "danger"} />
      ) : null}
      <form
        className="feeds__add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="field">
          <label htmlFor={id}>Or add a feed by its address</label>
          <span className="field__hint">
            A news site's RSS, or a Substack: its address with /feed at the end,
            like https://name.substack.com/feed.
          </span>
          <input
            autoComplete="off"
            className="input input-primary"
            id={id}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="https://name.substack.com/feed"
            spellCheck={false}
            type="url"
            value={address}
          />
        </div>
        <div className="actions actions--end">
          <Button
            disabled={checking || !address.trim()}
            type="submit"
            variant="primary"
          >
            {checking ? "Reading…" : "Add feed"}
          </Button>
        </div>
      </form>
    </div>
  );
}
