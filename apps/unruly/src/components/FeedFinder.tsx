"use client";
import { useId, useState, useTransition } from "react";
import { findFeeds } from "@/app/actions";
import { Button } from "@/components/kit/Button";
import type { FeedHit, FeedSource } from "@/lib/feedSearchParse";
import "./FeedFinder.css";

/**
 * Finding feeds instead of knowing their addresses: words search Substack,
 * news sites and blogs, and offer a Google News and a Hacker News feed for
 * the words themselves; a site's address finds the feeds it names. Each
 * result adds with one click. The person's topics are ready-made searches.
 */

const SOURCE: Record<FeedSource, string> = {
  feedly: "News site or blog",
  "google-news": "Google News",
  "hacker-news": "Hacker News",
  site: "From the site",
  substack: "Substack",
};

const WWW = /^www\./;

const hostOf = (address: string | null) => {
  if (!address) {
    return null;
  }
  try {
    return new URL(address).hostname.replace(WWW, "");
  } catch {
    return null;
  }
};

const readers = (n: number | null) => {
  if (!n) {
    return null;
  }
  return n >= 1000 ? `${Math.round(n / 1000)}k readers` : `${n} readers`;
};

function Hit({
  added,
  busy,
  hit,
  onAdd,
}: {
  added: boolean;
  busy: boolean;
  hit: FeedHit;
  onAdd: (hit: FeedHit) => void;
}) {
  const facts = [SOURCE[hit.source], hostOf(hit.site), readers(hit.subscribers)]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="finder__hit">
      <span className="finder__about">
        <strong className="finder__name">{hit.name}</strong>
        <span className="hint">{facts}</span>
        {hit.about ? <span className="finder__line">{hit.about}</span> : null}
      </span>
      {added ? (
        <span className="stamp stamp--good">Added</span>
      ) : (
        <Button
          aria-label={`Add ${hit.name}`}
          disabled={busy}
          onClick={() => onAdd(hit)}
          size="small"
          variant="secondary"
        >
          Add
        </Button>
      )}
    </li>
  );
}

export function FeedFinder({
  adding,
  feeds,
  onAdd,
  topics,
}: {
  /** True while a feed is being read before it is added. */
  adding: boolean;
  feeds: string[];
  onAdd: (feed: string, name: string) => void;
  topics: string[];
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState<string | null>(null);
  const [hits, setHits] = useState<FeedHit[]>([]);
  const [searching, start] = useTransition();

  const search = (words: string) => {
    const clean = words.trim();
    if (!clean) {
      return;
    }
    setQuery(clean);
    start(async () => {
      setHits(await findFeeds(clean));
      setSearched(clean);
    });
  };

  return (
    <div className="finder">
      <search>
        <form
          className="finder__search"
          onSubmit={(e) => {
            e.preventDefault();
            search(query);
          }}
        >
          <div className="field">
            <label htmlFor={id}>Find feeds</label>
            <span className="field__hint">
              Search by topic or name, or paste a site's address.
            </span>
            <input
              autoComplete="off"
              className="input input-primary"
              id={id}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="fintech, Matt Levine, or a site's address"
              type="search"
              value={query}
            />
          </div>
          <div className="actions actions--end">
            <Button
              disabled={searching || !query.trim()}
              type="submit"
              variant="primary"
            >
              {searching ? "Searching…" : "Search"}
            </Button>
          </div>
        </form>
      </search>
      {topics.length ? (
        <div className="finder__topics">
          <span className="hint">Your topics:</span>
          {topics.slice(0, 8).map((topic) => (
            <Button
              disabled={searching}
              key={topic}
              onClick={() => search(topic)}
              size="small"
              variant="teritiary"
            >
              {topic}
            </Button>
          ))}
        </div>
      ) : null}
      {searched && !searching ? (
        <section aria-live="polite" className="finder__results">
          {hits.length ? (
            <>
              <p className="hint">
                {hits.length} {hits.length === 1 ? "feed" : "feeds"} for "
                {searched}".
              </p>
              <ul aria-label="Feeds found" className="finder__hits">
                {hits.map((hit) => (
                  <Hit
                    added={feeds.includes(hit.feed)}
                    busy={adding}
                    hit={hit}
                    key={hit.feed}
                    onAdd={(h) => onAdd(h.feed, h.name)}
                  />
                ))}
              </ul>
            </>
          ) : (
            <p className="hint">
              No feeds found for "{searched}". Try other words, or paste the
              site's address.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
