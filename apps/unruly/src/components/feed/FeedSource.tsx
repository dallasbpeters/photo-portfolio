"use client";
import { type FormEvent, useState, useTransition } from "react";
import { type FeedTest, saveFeedSettings, testFeed } from "@/app/feed-actions";
import { Button } from "@/components/kit/Button";
import type { FieldKey, FieldState, Source } from "@/lib/settings";
import { SettingField } from "./SettingField";

/**
 * Where the Wire's stories come from, and that source's settings. Only the
 * chosen source's settings show; "Automatic" shows them all, and uses the
 * first that is set up. Test reads the source now, as the Wire would.
 */

const SOURCE_LABEL: Record<Source, string> = {
  auto: "Automatic: the first one set up",
  database: "A database",
  feed: "A JSON feed",
  sample: "Sample stories",
  webhook: "Stories sent to the webhook",
};

const SOURCE_ORDER: Source[] = [
  "auto",
  "database",
  "feed",
  "webhook",
  "sample",
];

const shows = (source: Source, part: "database" | "feed") =>
  source === "auto" || source === part;

export function FeedSource({
  fields,
  now,
}: {
  fields: Record<FieldKey, FieldState>;
  now: { count: number; error: string | null; from: string };
}) {
  const saved = (fields["feed.source"].value as Source | null) || "auto";
  const [source, setSource] = useState<Source>(saved);
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<FeedTest | null>(null);
  const [busy, start] = useTransition();

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values: Record<string, string> = {};
    for (const [key, value] of data) {
      values[key] = String(value);
    }
    start(async () => {
      const result = await saveFeedSettings(values);
      setError(result.error);
      setTest(result.error ? null : await testFeed());
    });
  };
  const clear = (key: FieldKey) =>
    start(async () => {
      const result = await saveFeedSettings({}, [key]);
      setError(result.error);
    });
  const field = (
    key: FieldKey,
    label: string,
    extra: { hint?: string; placeholder?: string } = {}
  ) => (
    <SettingField
      label={label}
      name={key}
      onClear={() => clear(key)}
      state={fields[key]}
      {...extra}
    />
  );

  return (
    <form aria-label="Story source" className="panel" onSubmit={save}>
      <h2 className="heading">Where stories come from</h2>
      <p className="hint">
        Now: {now.count} stories from {now.from}.
        {now.error ? ` ${now.error}.` : ""}
      </p>
      <label className="field">
        Source
        <select
          className="input input-primary"
          name="feed.source"
          onChange={(e) => setSource(e.target.value as Source)}
          value={source}
        >
          {SOURCE_ORDER.map((s) => (
            <option key={s} value={s}>
              {SOURCE_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      {shows(source, "database") ? (
        <fieldset className="setting__group">
          <legend className="setting__legend">Database</legend>
          {field("feed.databaseUrl", "Address", {
            hint: "A read-only login. The app only ever selects.",
            placeholder: "postgresql://reader:…@host/db",
          })}
          <div className="panel__row">
            {field("feed.table", "Table or view", { placeholder: "stories" })}
            {field("feed.orderBy", "Newest first by", {
              placeholder: "created_at",
            })}
          </div>
        </fieldset>
      ) : null}
      {shows(source, "feed") ? (
        <fieldset className="setting__group">
          <legend className="setting__legend">JSON feed</legend>
          {field("feed.url", "Address", {
            placeholder: "https://…/stories.json",
          })}
          {field("feed.token", "Token", {
            hint: "Sent as a bearer token. Leave it out if the feed is open.",
          })}
        </fieldset>
      ) : null}
      {source === "webhook" ? (
        <p className="hint">
          Stories come from the webhook below. Make its secret, then give the
          address and secret to whoever sends the stories.
        </p>
      ) : null}
      {error ? (
        <p className="notice admin__error" role="alert">
          {error}
        </p>
      ) : null}
      {test ? <TestResult test={test} /> : null}
      <div className="actions actions--end">
        <Button
          disabled={busy}
          onClick={() => start(async () => setTest(await testFeed(source)))}
          variant="teritiary"
        >
          Test {source === "auto" ? "" : "this source"}
        </Button>
        <Button disabled={busy} type="submit" variant="primary">
          {busy ? "Saving…" : "Save and test"}
        </Button>
      </div>
    </form>
  );
}

function TestResult({ test }: { test: FeedTest }) {
  const good = !(test.error || test.sample);
  return (
    <div className={`notice ${good ? "" : "admin__error"}`} role="status">
      <p>
        {good
          ? `Read ${test.count} stories from ${test.from}.`
          : `Showing sample stories. ${test.error ?? "No source is set up."}`}
      </p>
      {good && test.titles.length ? (
        <ul className="setting__titles">
          {test.titles.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
