"use client";
import { useId, useRef, useState, useTransition } from "react";
import { type FeedTest, trySource } from "@/app/feed-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import type { FieldState } from "@/lib/settings";

/**
 * News feeds: the addresses of one or more news feeds (RSS, Atom, or a JSON
 * list). Most news sites have one. Test reads them as they are typed,
 * saving nothing; Use makes them the Wire's source.
 */

type Tried = FeedTest & { problem: string | null };

export function TestResult({ test }: { test: Tried }) {
  if (test.problem) {
    return <Alert title={test.problem} variant="danger" />;
  }
  if (test.error || test.sample) {
    return (
      <Alert title="That didn't work." variant="danger">
        {test.error ?? "Nothing came back."}
      </Alert>
    );
  }
  return (
    <Alert title={`It works: ${test.count} stories.`} variant="primary">
      <ul className="setting__titles">
        {test.titles.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </Alert>
  );
}

export function NewsFeedSetup({
  addresses,
  hasToken,
  inUse,
  onUse,
}: {
  addresses: FieldState;
  hasToken: boolean;
  inUse: boolean;
  onUse: (values: Record<string, string>) => void;
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [needsToken, setNeedsToken] = useState(hasToken);
  const [test, setTest] = useState<Tried | null>(null);
  const [testing, start] = useTransition();
  const values = () => {
    const out: Record<string, string> = {};
    for (const [k, v] of new FormData(form.current ?? undefined)) {
      out[k] = String(v);
    }
    return out;
  };
  const works = test && !(test.problem || test.error || test.sample);
  return (
    <form
      className="setting__group"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setTest(await trySource("feed", values())));
      }}
      ref={form}
    >
      <div className="field">
        <label htmlFor={id}>Feed addresses, one per line</label>
        <span className="field__hint">
          Most news sites have one. Look for "RSS" on the site, or try its
          address with /feed at the end. A Substack's is its address with /feed,
          like https://name.substack.com/feed.
          {addresses.from === "env"
            ? " These come from Vercel; saving here replaces them."
            : ""}
        </span>
        <textarea
          className="input textarea-primary"
          defaultValue={addresses.value ?? ""}
          id={id}
          name="feed.url"
          placeholder={
            "https://spectrum.ieee.org/feeds/topic/robotics.rss\nhttps://www.therobotreport.com/feed/"
          }
          rows={4}
          spellCheck={false}
        />
      </div>
      <label className="checkbox-primary">
        <input
          checked={needsToken}
          onChange={(e) => setNeedsToken(e.target.checked)}
          type="checkbox"
        />
        A feed needs a password or token
      </label>
      {needsToken ? (
        <label className="field">
          Token
          <span className="field__hint">
            {hasToken
              ? "One is saved. Leave blank to keep it."
              : "Sent with every feed."}
          </span>
          <input
            autoComplete="off"
            className="input input-primary"
            name="feed.token"
            type="password"
          />
        </label>
      ) : null}
      {test ? <TestResult test={test} /> : null}
      <div className="actions actions--end">
        <Button
          disabled={testing}
          type="submit"
          variant={works ? "teritiary" : "primary"}
        >
          {testing ? "Reading…" : "Test"}
        </Button>
        <Button
          disabled={!works}
          onClick={() => onUse(values())}
          variant={works ? "primary" : "teritiary"}
        >
          {inUse ? "Save changes" : "Use these feeds"}
        </Button>
      </div>
    </form>
  );
}
