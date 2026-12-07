"use client";
import { useRef, useState, useTransition } from "react";
import {
  type FeedResult,
  type FeedTest,
  saveFeedSettings,
  trySource,
} from "@/app/feed-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import type { FieldKey, FieldState } from "@/lib/settings";
import { SettingField } from "./SettingField";

/**
 * A source the app reads itself: a database or a web feed. Type its
 * settings, test them as they are (nothing is saved by a test), then use
 * it. A secret already saved is kept unless something new is typed.
 */

type Kind = "database" | "feed";

const FIELDS_OF: Record<
  Kind,
  { hint?: string; key: FieldKey; label: string; placeholder?: string }[]
> = {
  database: [
    {
      hint: "Ask for a read-only login. The app only ever reads.",
      key: "feed.databaseUrl",
      label: "Database address",
      placeholder: "postgresql://reader:…@host/db",
    },
    {
      key: "feed.table",
      label: "Table or view with the stories",
      placeholder: "stories",
    },
    {
      hint: "The column that says how new a story is.",
      key: "feed.orderBy",
      label: "Newest first by",
      placeholder: "created_at",
    },
  ],
  feed: [
    {
      hint: "A web address that lists stories as JSON.",
      key: "feed.url",
      label: "Feed address",
      placeholder: "https://…/stories.json",
    },
    {
      hint: "Only if the feed asks for one.",
      key: "feed.token",
      label: "Access token",
    },
  ],
};

function TestResult({ test }: { test: FeedTest & { problem: string | null } }) {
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

export function PullSetup({
  fields,
  inUse,
  kind,
  onUse,
  run,
}: {
  fields: Record<FieldKey, FieldState>;
  inUse: boolean;
  kind: Kind;
  onUse: (values: Record<string, string>) => void;
  run: (job: () => Promise<FeedResult>) => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [test, setTest] = useState<
    (FeedTest & { problem: string | null }) | null
  >(null);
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
        start(async () => setTest(await trySource(kind, values())));
      }}
      ref={form}
    >
      {FIELDS_OF[kind].map((f) => (
        <SettingField
          hint={f.hint}
          key={f.key}
          label={f.label}
          name={f.key}
          onClear={() => run(() => saveFeedSettings({}, [f.key]))}
          placeholder={f.placeholder}
          state={fields[f.key]}
        />
      ))}
      {test ? <TestResult test={test} /> : null}
      <div className="actions actions--end">
        <Button
          disabled={testing}
          type="submit"
          variant={works ? "teritiary" : "primary"}
        >
          {testing ? "Testing…" : "Test"}
        </Button>
        <Button
          disabled={!works}
          onClick={() => onUse(values())}
          variant={works ? "primary" : "teritiary"}
        >
          {inUse ? "Save changes" : "Use this source"}
        </Button>
      </div>
    </form>
  );
}
