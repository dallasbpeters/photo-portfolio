import { useCallback, useEffect, useRef, useState } from "react";
import { docsSlugOf } from "../../../config/docsSite.js";
import { kitDiff, type RuleChange } from "../../../config/kitDiff.js";
import { Button } from "../ui/button";
import type { KitSaveState } from "./useKitAutosave";
import "./KitSiteSync.css";

/**
 * Sync a kit to the app built from it (the Pretex[t] demo, Unruly Authors):
 * whether the app shows the kit as saved, what differs, and with Sync, a
 * watch until it does. Each app reads its kit live through its own
 * /api/brand-kit, kept at the edge for a minute (apps/pretext/api/
 * brand-kit.ts, apps/unruly/src/app/api/brand-kit/route.ts), so a sync is
 * a wait, not a deploy.
 */

interface KitSite {
  /** The app's own page showing the kit, when it has one. */
  kitPage?: string;
  name: string;
  url: string;
}

/** By the kit's docs slug (config/docsSite.ts docsSlugOf). */
const SITES: Record<string, KitSite> = {
  pretext: {
    kitPage: "https://pretext.dallaspeters.com/#/kit",
    name: "the demo",
    url: "https://pretext.dallaspeters.com",
  },
  "unruly-authors": {
    name: "the app",
    url: "https://unruly-authors.vercel.app",
  },
};
const POLL_MS = 10_000;
const MAX_POLLS = 12;
const SYNCED_KEY = "kit-site-synced-at:";

type Status =
  | { kind: "checking" }
  | { kind: "error"; message: string }
  | { kind: "unreachable" }
  | { changes: RuleChange[]; kind: "ready" };

async function stylesheet(url: string) {
  const res = await fetch(url, { cache: "no-store", redirect: "manual" });
  // The app redirects to its saved copy when it can't read the kit.
  if (res.type === "opaqueredirect") {
    return null;
  }
  if (!res.ok) {
    throw new Error(`The app answered HTTP ${res.status}.`);
  }
  return res.text();
}

async function check({ url: site }: KitSite): Promise<Status> {
  const [demo, kit] = await Promise.all([
    stylesheet(`${site}/api/brand-kit`),
    stylesheet(`${site}/api/brand-kit?v=check-${Date.now()}`),
  ]);
  if (demo === null || kit === null) {
    return { kind: "unreachable" };
  }
  return { changes: kitDiff(demo, kit), kind: "ready" };
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const readSyncedAt = (slug: string) => {
  try {
    return localStorage.getItem(SYNCED_KEY + slug);
  } catch {
    return null;
  }
};

const saveSyncedAt = (slug: string, when: string) => {
  try {
    localStorage.setItem(SYNCED_KEY + slug, when);
  } catch {
    // Shown for this visit without storage.
  }
};

const capital = (words: string) =>
  words.charAt(0).toUpperCase() + words.slice(1);

const timeOf = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  });

function label(status: Status, syncing: number | null, where: string): string {
  if (syncing !== null) {
    return `Syncing… (${syncing * (POLL_MS / 1000)}s)`;
  }
  if (status.kind === "checking") {
    return `Checking ${where}…`;
  }
  if (status.kind === "error") {
    return `Couldn't check: ${status.message}`;
  }
  if (status.kind === "unreachable") {
    return `${capital(where)} can't read the kit and is using its saved copy.`;
  }
  const n = status.changes.length;
  return n
    ? `${n} ${n === 1 ? "change" : "changes"} not on ${where} yet`
    : "Up to date";
}

function ChangeList({ changes }: { changes: RuleChange[] }) {
  return (
    <ul className="kit-site-sync__changes">
      {changes.map(({ group, selector, changes: properties }) => (
        <li key={selector}>
          <strong>{group}</strong> <code>{selector}</code>
          <ul>
            {properties.map(({ after, before, property }) => (
              <li key={property}>
                <code>{property}</code>{" "}
                {before === undefined ? "added" : <del>{before}</del>}
                {after === undefined ? " removed" : <> → {after}</>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** Polls until the demo matches the kit, or gives up after two minutes. */
async function watchUntilSynced(
  site: KitSite,
  onTick: (n: number) => void,
  isCancelled: () => boolean,
  n = 1
): Promise<Status> {
  const status = await check(site);
  const settled = status.kind !== "ready" || !status.changes.length;
  if (settled || n > MAX_POLLS || isCancelled()) {
    return status;
  }
  onTick(n);
  await wait(POLL_MS);
  return watchUntilSynced(site, onTick, isCancelled, n + 1);
}

export function KitSiteSync({
  kitName,
  saveState,
}: {
  kitName: string;
  saveState: KitSaveState;
}) {
  const slug = docsSlugOf(kitName);
  const site = SITES[slug];
  const [status, setStatus] = useState<Status>({ kind: "checking" });
  const [syncing, setSyncing] = useState<number | null>(null);
  const [syncedAt, setSyncedAt] = useState(() => readSyncedAt(slug));
  const [applied, setApplied] = useState<RuleChange[]>([]);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    []
  );

  const run = useCallback(() => {
    if (!site) {
      return;
    }
    setStatus({ kind: "checking" });
    check(site).then(setStatus, (e: Error) =>
      setStatus({ kind: "error", message: e.message })
    );
  }, [site]);

  // Checked on open and after each save lands.
  useEffect(() => {
    if (saveState === "saved") {
      run();
    }
  }, [run, saveState]);

  if (!site) {
    return null;
  }

  const sync = async () => {
    const pending = status.kind === "ready" ? status.changes : [];
    setSyncing(0);
    try {
      const done = await watchUntilSynced(
        site,
        setSyncing,
        () => !alive.current
      );
      setStatus(done);
      if (done.kind === "ready" && !done.changes.length) {
        const when = new Date().toISOString();
        saveSyncedAt(slug, when);
        setSyncedAt(when);
        setApplied(pending);
      }
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
    } finally {
      setSyncing(null);
    }
  };

  const pending = status.kind === "ready" ? status.changes : [];
  const busy = syncing !== null || status.kind === "checking";
  return (
    <div className="kit-site-sync stack stack--snug">
      <p
        className="kit-site-sync__status"
        data-state={pending.length ? "pending" : status.kind}
        role="status"
      >
        {label(status, syncing, site.name)}
      </p>
      <div className="editor-shell__buttons">
        <Button
          disabled={busy || saveState !== "saved"}
          onClick={pending.length ? () => void sync() : run}
          type="button"
          variant={pending.length ? "default" : "ghost"}
        >
          {pending.length ? `Sync to ${site.name}` : "Check again"}
        </Button>
      </div>
      <p className="kit-site-sync__note">
        {syncedAt ? `Last synced ${timeOf(syncedAt)}. ` : null}
        {saveState === "saved"
          ? `${capital(site.name)} picks up saved kit changes within about a minute.`
          : "Syncs once the kit has saved."}{" "}
        <a href={site.kitPage ?? site.url} rel="noreferrer" target="_blank">
          {site.kitPage ? `Open ${site.name}'s kit` : `Open ${site.name}`}
        </a>
      </p>
      {pending.length ? <ChangeList changes={pending} /> : null}
      {!pending.length && applied.length ? (
        <>
          <p className="kit-site-sync__note">Now on {site.name}:</p>
          <ChangeList changes={applied} />
        </>
      ) : null}
    </div>
  );
}
