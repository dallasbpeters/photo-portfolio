import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import { useCallback, useEffect, useState } from "react";
import {
  kitDiff,
  type RuleChange,
  revisionOf,
} from "../../../../config/kitDiff";
import { Badge, type BadgeVariant } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Text } from "../kit/Text";
import { Glyph } from "../stages/Glyph";
import "./KitSync.css";

/**
 * Sync with the brand kit: checks the kit as it is now against the copy this
 * page runs on, lists what differs, and with Sync loads the kit's copy here
 * at once. Everyone else gets it within about a minute (api/brand-kit.ts).
 */

const SYNCED_KEY = "pretext-kit-synced-at";

type Status =
  | { kind: "checking" }
  | { kind: "error"; message: string }
  | { kind: "unreachable" }
  | { changes: RuleChange[]; kind: "ready"; live: string; revision: string };

const kitLink = () =>
  document.querySelector<HTMLLinkElement>(
    'link[rel="stylesheet"][href*="brand-kit"], link[rel="stylesheet"][href*="pretext-kit"]'
  );

/** The kit's stylesheet as the kit gives it now, past every cache. */
const liveUrl = (link: HTMLLinkElement, key: string) => {
  const url = new URL(link.href);
  url.search = url.pathname.startsWith("/api/") ? `?v=${key}` : "";
  return url.href;
};

async function fetchCss(url: string, cache: RequestCache) {
  const response = await fetch(url, { cache });
  if (!response.ok) {
    throw new Error(`The kit stylesheet answered HTTP ${response.status}.`);
  }
  return { css: await response.text(), redirected: response.redirected };
}

async function check(): Promise<Status> {
  const link = kitLink();
  if (!link) {
    return { kind: "error", message: "This page has no kit stylesheet." };
  }
  const [applied, live] = await Promise.all([
    fetchCss(link.href, "force-cache"),
    fetchCss(liveUrl(link, `check-${Date.now()}`), "no-store"),
  ]);
  if (live.redirected) {
    return { kind: "unreachable" };
  }
  return {
    changes: kitDiff(applied.css, live.css),
    kind: "ready",
    live: live.css,
    revision: await revisionOf(live.css),
  };
}

const readSyncedAt = () => {
  try {
    return localStorage.getItem(SYNCED_KEY);
  } catch {
    return null;
  }
};

const saveSyncedAt = (when: string) => {
  try {
    localStorage.setItem(SYNCED_KEY, when);
  } catch {
    // The time shows for this visit without storage.
  }
};

const timeOf = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  });

function statusBadge(status: Status): [BadgeVariant, string] {
  if (status.kind === "checking") {
    return ["paused", "Checking the kit…"];
  }
  if (status.kind === "error") {
    return ["error", "Couldn't check the kit"];
  }
  if (status.kind === "unreachable") {
    return ["warning", "Kit unreachable: using the saved copy"];
  }
  const n = status.changes.length;
  return n
    ? ["warning", `${n} ${n === 1 ? "change" : "changes"} to sync`]
    : ["success", "Up to date"];
}

function ChangeList({ changes }: { changes: RuleChange[] }) {
  if (!changes.length) {
    return null;
  }
  return (
    <ul className="kit-sync__changes">
      {changes.map(({ group, selector, changes: properties }) => (
        <li key={selector}>
          <Text as="strong" variant="small">
            {group}
          </Text>{" "}
          <code className="kit-sync__selector">{selector}</code>
          <ul>
            {properties.map(({ property, before, after }) => (
              <li key={property}>
                <code>{property}</code>{" "}
                {before === undefined ? "added" : <del>{before}</del>}
                {after === undefined ? (
                  " removed"
                ) : (
                  <>
                    {" "}
                    → <ins>{after}</ins>
                  </>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function KitSync() {
  const [status, setStatus] = useState<Status>({ kind: "checking" });
  const [syncedAt, setSyncedAt] = useState(readSyncedAt);
  const [applied, setApplied] = useState<RuleChange[]>([]);
  const run = useCallback(() => {
    setStatus({ kind: "checking" });
    check().then(setStatus, (error: Error) =>
      setStatus({ kind: "error", message: error.message })
    );
  }, []);
  useEffect(run, [run]);

  const sync = async () => {
    const link = kitLink();
    if (!link || status.kind !== "ready") {
      return;
    }
    const href = liveUrl(link, status.revision);
    // Load it first, so the swap doesn't flash the page unstyled.
    await fetch(href).catch(() => undefined);
    link.href = href;
    const when = new Date().toISOString();
    saveSyncedAt(when);
    setSyncedAt(when);
    setApplied(status.changes);
    setStatus({ ...status, changes: [] });
  };

  const [variant, label] = statusBadge(status);
  const pending = status.kind === "ready" ? status.changes : [];
  return (
    <Card className="kit-sync">
      <div className="kit-sync__head">
        <Badge variant={variant}>{label}</Badge>
        <Button
          disabled={status.kind === "checking"}
          leadingIcon={<Glyph icon={RefreshIcon} />}
          onClick={pending.length ? sync : run}
          variant={pending.length ? "primary" : "ghost"}
        >
          {pending.length ? "Sync from the kit" : "Check the kit"}
        </Button>
      </div>
      <Text variant="small">
        {syncedAt ? `Last synced ${timeOf(syncedAt)}. ` : null}
        Kit changes reach everyone within about a minute; Sync shows them here
        now.
        {status.kind === "error" ? ` ${status.message}` : null}
      </Text>
      <ChangeList changes={pending} />
      {!pending.length && applied.length ? (
        <>
          <Text variant="small">Synced just now:</Text>
          <ChangeList changes={applied} />
        </>
      ) : null}
    </Card>
  );
}
