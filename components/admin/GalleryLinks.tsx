import Copy01Icon from "@hugeicons-pro/core-stroke-standard/Copy01Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import FavouriteIcon from "@hugeicons-pro/core-stroke-standard/FavouriteIcon";
import LinkSquare02Icon from "@hugeicons-pro/core-stroke-standard/LinkSquare02Icon";
import UnavailableIcon from "@hugeicons-pro/core-stroke-standard/UnavailableIcon";
import { Plus } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  downloadName,
  type GallerySettings,
  type GalleryShare,
  isExpired,
} from "../../config/gallery";
import { galleryLink, galleryLinksApi } from "../../services/galleryService";
import type { CollectionItem } from "../../types";
import { AdminListNote, AdminRowAction } from "./AdminList";
import { useConfirm } from "./ConfirmProvider";

/**
 * A collection's client links: each one a private gallery a client opens
 * without signing in (app/spa-pages/GalleryPage.tsx), with its own password,
 * expiry, download setting and favorites limit. Made and changed in place,
 * under the collection, so the photos being sent stay in view.
 */

const labelClass = "text-sm uppercase tracking-widest text-white/90";
const NOT_DIGIT = /\D/g;

const dateOf = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** "2026-12-31" for a date input, from a stored ISO time. */
const dayOf = (iso: string | null): string => (iso ? iso.slice(0, 10) : "");

const copy = async (text: string, done: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it instead.");
  }
};

const statusOf = (share: GalleryShare): string => {
  if (share.revokedAt) {
    return "Off";
  }
  if (isExpired(share.expiresAt)) {
    return "Expired";
  }
  return share.hasPassword ? "Live · password" : "Live";
};

function LinkForm({
  collectionName,
  initial,
  onCancel,
  onSave,
}: {
  collectionName: string;
  initial: GalleryShare | null;
  onCancel: () => void;
  onSave: (settings: GallerySettings) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? collectionName);
  const [message, setMessage] = useState(initial?.message ?? "");
  const [password, setPassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);
  const [expires, setExpires] = useState(dayOf(initial?.expiresAt ?? null));
  const [limit, setLimit] = useState(
    initial?.pickLimit ? String(initial.pickLimit) : ""
  );
  const [downloads, setDownloads] = useState(initial?.allowDownloads ?? true);
  const [busy, setBusy] = useState(false);
  const id = useId();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    let pw: string | null | undefined;
    if (password) {
      pw = password;
    } else if (clearPassword) {
      pw = null;
    }
    try {
      await onSave({
        allowDownloads: downloads,
        expiresAt: expires || null,
        message,
        password: pw,
        pickLimit: limit ? Number(limit) : null,
        title,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="mb-4 grid gap-4 rounded-control border border-white/10 p-4 sm:grid-cols-2"
      onSubmit={(e) => void submit(e)}
    >
      <div className="grid gap-2">
        <label className={labelClass} htmlFor={`${id}-title`}>
          Title the client sees
        </label>
        <Input
          id={`${id}-title`}
          onChange={(e) => setTitle(e.target.value)}
          size="lg"
          value={title}
        />
      </div>
      <div className="grid gap-2">
        <label className={labelClass} htmlFor={`${id}-password`}>
          {initial?.hasPassword ? "New password" : "Password (optional)"}
        </label>
        <Input
          autoComplete="new-password"
          id={`${id}-password`}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={
            initial?.hasPassword ? "Leave blank to keep it" : "No password"
          }
          size="lg"
          value={password}
        />
      </div>
      <div className="grid gap-2 sm:col-span-2">
        <label className={labelClass} htmlFor={`${id}-message`}>
          Message
        </label>
        <textarea
          className="min-h-20 rounded-control border border-white/15 bg-transparent px-2.5 py-2 text-sm text-white"
          id={`${id}-message`}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Hi! Here are your photos. Heart your favorites and send them back when you're done."
          value={message}
        />
      </div>
      <div className="grid gap-2">
        <label className={labelClass} htmlFor={`${id}-expires`}>
          Open until (optional)
        </label>
        <Input
          id={`${id}-expires`}
          onChange={(e) => setExpires(e.target.value)}
          size="lg"
          type="date"
          value={expires}
        />
      </div>
      <div className="grid gap-2">
        <label className={labelClass} htmlFor={`${id}-limit`}>
          Favorites allowed (optional)
        </label>
        <Input
          face="numeric"
          id={`${id}-limit`}
          inputMode="numeric"
          min={1}
          onChange={(e) => setLimit(e.target.value.replace(NOT_DIGIT, ""))}
          placeholder="No limit"
          size="lg"
          value={limit}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:col-span-2">
        <div className="flex items-center gap-2 text-sm text-white/80">
          <Checkbox
            checked={downloads}
            id={`${id}-downloads`}
            onChange={(e) => setDownloads(e.target.checked)}
          />
          <label htmlFor={`${id}-downloads`}>
            Let the client download full-size files
          </label>
        </div>
        {initial?.hasPassword ? (
          <div className="flex items-center gap-2 text-sm text-white/80">
            <Checkbox
              checked={clearPassword}
              id={`${id}-clear`}
              onChange={(e) => setClearPassword(e.target.checked)}
            />
            <label htmlFor={`${id}-clear`}>Remove the password</label>
          </div>
        ) : null}
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button
          disabled={busy || !title.trim()}
          type="submit"
          variant="default"
        >
          {initial ? "Save link" : "Make link"}
        </Button>
        <Button onClick={onCancel} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** What the owner knows about a link at a glance. */
const factsOf = (share: GalleryShare): string =>
  [
    share.viewCount > 0
      ? `Opened ${share.viewCount} ${share.viewCount === 1 ? "time" : "times"}`
      : "Not opened yet",
    share.expiresAt ? `until ${dateOf(share.expiresAt)}` : null,
    share.pickLimit ? `${share.pickLimit} favorites allowed` : null,
    share.allowDownloads ? null : "no downloads",
  ]
    .filter(Boolean)
    .join(" · ");

/** The client's favorites so far, and whether they sent them; null if none. */
const answerOf = (share: GalleryShare): string | null => {
  const n = share.picks.length;
  if (n === 0 && !share.submittedAt) {
    return null;
  }
  const sent = share.submittedAt
    ? `sent by ${share.clientName ?? "the client"} on ${dateOf(share.submittedAt)}`
    : "not sent yet";
  return [`${n} ${n === 1 ? "favorite" : "favorites"}`, sent, share.clientEmail]
    .filter(Boolean)
    .join(" · ");
};

function LinkRow({
  items,
  onEdit,
  onRevoke,
  onShowPicks,
  share,
  showingPicks,
}: {
  items: CollectionItem[];
  onEdit: () => void;
  onRevoke: () => void;
  onShowPicks: () => void;
  share: GalleryShare;
  showingPicks: boolean;
}) {
  const link = galleryLink(share.token);
  const live = !(share.revokedAt || isExpired(share.expiresAt));
  const picked = items.filter((i) => share.picks.includes(i.id));
  const names = () => {
    const taken = new Set<string>();
    return picked.map((i) => downloadName(i, taken)).join("\n");
  };
  const answer = answerOf(share);
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 border-white/10 border-t py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-white">
          {share.title}{" "}
          <span className="ml-2 text-white/50 text-xs uppercase tracking-widest">
            {statusOf(share)}
          </span>
        </p>
        <p className="mt-1 text-sm text-white/60 tabular-nums">
          {factsOf(share)}
        </p>
        {answer ? (
          <p className="mt-1 text-sm text-white/80 tabular-nums">{answer}</p>
        ) : null}
        {share.clientNote ? (
          <p className="mt-1 whitespace-pre-line text-sm text-white/70">
            “{share.clientNote}”
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {live ? (
          <AdminRowAction
            icon={Copy01Icon}
            label="Copy link"
            onClick={() => void copy(link, "Link copied")}
          />
        ) : null}
        {live ? (
          <AdminRowAction
            href={link}
            icon={LinkSquare02Icon}
            label="Open as the client"
          />
        ) : null}
        {picked.length > 0 ? (
          <>
            <AdminRowAction
              icon={FavouriteIcon}
              label={
                showingPicks ? "Stop showing favorites" : "Show favorites below"
              }
              onClick={onShowPicks}
              pressed={showingPicks}
            />
            <Button
              onClick={() =>
                void copy(names(), `${picked.length} file names copied`)
              }
              size="sm"
              type="button"
              variant="ghost"
            >
              Copy file names
            </Button>
          </>
        ) : null}
        {share.revokedAt ? null : (
          <>
            <AdminRowAction
              icon={Edit02Icon}
              label="Change settings"
              onClick={onEdit}
            />
            <AdminRowAction
              danger
              icon={UnavailableIcon}
              label="Turn off link"
              onClick={onRevoke}
            />
          </>
        )}
      </div>
    </li>
  );
}

export function GalleryLinks({
  collectionId,
  collectionName,
  items,
  onShowPicks,
}: {
  collectionId: string;
  collectionName: string;
  items: CollectionItem[];
  /** The ids to mark in the grid below, or null for none. */
  onShowPicks: (ids: string[] | null) => void;
}) {
  const { confirm } = useConfirm();
  const [shares, setShares] = useState<GalleryShare[] | null>(null);
  const [editing, setEditing] = useState<"new" | string | null>(null);
  const [showing, setShowing] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    galleryLinksApi
      .list(collectionId)
      .then((s) => live && setShares(s))
      .catch(() => live && setShares([]));
    return () => {
      live = false;
    };
  }, [collectionId]);

  const replace = (saved: GalleryShare) =>
    setShares((all) => [
      saved,
      ...(all ?? []).filter((s) => s.token !== saved.token),
    ]);

  const save = async (settings: GallerySettings) => {
    try {
      if (editing === "new") {
        const made = await galleryLinksApi.create(collectionId, settings);
        replace(made);
        await copy(galleryLink(made.token), "Link made and copied");
      } else if (editing) {
        replace(await galleryLinksApi.update(collectionId, editing, settings));
        toast.success("Link saved");
      }
      setEditing(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the link");
    }
  };

  const revoke = async (share: GalleryShare) => {
    const ok = await confirm({
      confirmLabel: "Turn off",
      description: `Anyone with the link to "${share.title}" will see that it isn't available. Their favorites stay here.`,
      destructive: true,
      title: "Turn off this link?",
    });
    if (!ok) {
      return;
    }
    try {
      replace(await galleryLinksApi.revoke(collectionId, share.token));
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't turn the link off"
      );
    }
  };

  const editingShare = shares?.find((s) => s.token === editing) ?? null;

  return (
    <section aria-label="Client links" className="mb-5">
      <div className="mb-2 flex items-center justify-between gap-4">
        <h3 className={labelClass}>Client links</h3>
        {editing === null ? (
          <Button
            onClick={() => setEditing("new")}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Plus size={14} /> Share with a client
          </Button>
        ) : null}
      </div>
      {editing === null ? null : (
        <LinkForm
          collectionName={collectionName}
          initial={editingShare}
          key={editing}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}
      {shares === null ? <AdminListNote>Loading…</AdminListNote> : null}
      {shares?.length === 0 && editing === null ? (
        <AdminListNote>
          Send these photos as a private gallery. The client can heart favorites
          and download them, no account needed.
        </AdminListNote>
      ) : null}
      {shares && shares.length > 0 ? (
        <ul>
          {shares.map((share) => (
            <LinkRow
              items={items}
              key={share.token}
              onEdit={() => setEditing(share.token)}
              onRevoke={() => void revoke(share)}
              onShowPicks={() => {
                const next = showing === share.token ? null : share.token;
                setShowing(next);
                onShowPicks(next ? share.picks : null);
              }}
              share={share}
              showingPicks={showing === share.token}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
