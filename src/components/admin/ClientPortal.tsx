import { Check, MessageSquare, Upload } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ASSET_STATUS_LABELS } from "../../../config/assetLibrary";
import {
  CLIENT_UPLOAD_PREFIX,
  type PortalAsset,
  type PortalCollection,
} from "../../../config/clientPortal";
import { isVideoUploadType, UPLOAD_TYPES } from "../../../config/uploads";
import { uploadClip } from "../../boards/io/uploadClip";
import {
  clientPortalApi,
  portalCommentsApi,
} from "../../services/clientPortalApi";
import { portfolioService } from "../../services/portfolioService";
import { optimizedImageSrc } from "../OptimizedImage";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { AssetComments, type CommentsApi } from "./AssetComments";
import "./ClientPortal.css";

/** What the client reads for each status: theirs to answer, or settled. */
const STATUS_WORDS: Record<PortalAsset["status"], string> = {
  approved: "Approved",
  draft: "Changes asked for",
  final: ASSET_STATUS_LABELS.final,
  review: "Waiting for you",
};

/**
 * What a client sees once signed in: the collections shared with them. On
 * each file they leave comments pinned to a spot or a moment, approve it or
 * ask for changes, and, where the share allows, add files of their own.
 */
export function ClientPortal({
  onCount,
}: {
  /** How many collections are shared, once known. */
  onCount?: (count: number) => void;
}) {
  const [collections, setCollections] = useState<PortalCollection[] | null>(
    null
  );
  const [open, setOpen] = useState<PortalAsset | null>(null);

  useEffect(() => {
    clientPortalApi
      .collections()
      .then(setCollections)
      .catch(() => setCollections([]));
  }, []);
  const count = collections?.length;
  const report = useRef(onCount);
  report.current = onCount;
  useEffect(() => {
    if (count !== undefined) {
      report.current?.(count);
    }
  }, [count]);

  const patch = (url: string, change: Partial<PortalAsset>) => {
    setCollections((list) =>
      (list ?? []).map((c) => ({
        ...c,
        assets: c.assets.map((a) => (a.url === url ? { ...a, ...change } : a)),
      }))
    );
    setOpen((a) => (a?.url === url ? { ...a, ...change } : a));
  };

  if (!collections?.length) {
    return null;
  }
  return (
    <section className="client-portal">
      <h2 className="client-portal__title">Shared with you</h2>
      {collections.map((collection) => (
        <CollectionView
          collection={collection}
          key={collection.id}
          onAdded={setCollections}
          onOpen={setOpen}
        />
      ))}
      <Dialog
        onOpenChange={(next) => (next ? undefined : setOpen(null))}
        open={open !== null}
      >
        <DialogContent layout="form" size="lg">
          {open ? (
            <AssetReview
              asset={open}
              onChange={(change) => patch(open.url, change)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function CollectionView({
  collection,
  onAdded,
  onOpen,
}: {
  collection: PortalCollection;
  onAdded: (next: PortalCollection[]) => void;
  onOpen: (asset: PortalAsset) => void;
}) {
  const waiting = collection.assets.filter((a) => a.status === "review").length;
  return (
    <article className="client-portal__collection">
      <header className="client-portal__head">
        <div>
          <h3 className="client-portal__name">{collection.name}</h3>
          {collection.description ? (
            <p className="client-portal__note">{collection.description}</p>
          ) : null}
          <p className="client-portal__note">
            {collection.assets.length}{" "}
            {collection.assets.length === 1 ? "file" : "files"}
            {waiting > 0 ? ` · ${waiting} waiting for you` : ""}
          </p>
        </div>
        {collection.canUpload ? (
          <PortalUpload collectionId={collection.id} onAdded={onAdded} />
        ) : null}
      </header>
      {collection.assets.length === 0 ? (
        <p className="client-portal__note">Nothing here yet.</p>
      ) : (
        <ul className="client-portal__grid">
          {collection.assets.map((asset) => (
            <li key={asset.id}>
              <button
                className="client-portal__tile"
                onClick={() => onOpen(asset)}
                type="button"
              >
                {asset.kind === "video" ? (
                  <video
                    className="client-portal__thumb"
                    muted
                    preload="metadata"
                    src={asset.url}
                  />
                ) : (
                  <img
                    alt={asset.title ?? ""}
                    className="client-portal__thumb"
                    height={asset.height ?? 240}
                    loading="lazy"
                    src={optimizedImageSrc(asset.url, 640)}
                    width={asset.width ?? 320}
                  />
                )}
                <span className="client-portal__meta">
                  <span
                    className="client-portal__status"
                    data-status={asset.status}
                  >
                    {STATUS_WORDS[asset.status]}
                  </span>
                  {asset.openComments > 0 ? (
                    <span className="client-portal__count">
                      <MessageSquare aria-hidden size={12} />
                      {asset.openComments}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** One file, big, with its comments and the client's answer. */
export function AssetReview({
  asset,
  canAnswer = true,
  children,
  commentsApi = portalCommentsApi,
  onChange,
  words = STATUS_WORDS,
}: {
  asset: PortalAsset;
  /** Whether to ask for their answer: the admin looking at the page has none. */
  canAnswer?: boolean;
  /** Set under the file's name. */
  children?: ReactNode;
  commentsApi?: CommentsApi;
  onChange: (change: Partial<PortalAsset>) => void;
  /** What each status is called. */
  words?: Record<PortalAsset["status"], string>;
}) {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // Remounted after asking for changes, so the new comment shows in the thread.
  const [round, setRound] = useState(0);

  const answer = async (decision: "approve" | "changes") => {
    setBusy(true);
    try {
      const done = await clientPortalApi.decide(asset.url, decision, note);
      onChange({ status: done.status as PortalAsset["status"] });
      if (decision === "changes") {
        setAsking(false);
        setNote("");
        setRound((n) => n + 1);
      }
      toast.success(
        decision === "approve" ? "Approved" : "Sent: your changes are noted"
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not save your answer"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="client-portal__review">
      <DialogTitle>{asset.title || "Untitled"}</DialogTitle>
      <p className="client-portal__status" data-status={asset.status}>
        {words[asset.status]}
      </p>
      {children}
      {canAnswer ? (
        <div className="client-portal__answer">
          {asking ? (
            <>
              <textarea
                aria-label="What should change"
                className="client-portal__field"
                onChange={(e) => setNote(e.target.value)}
                placeholder="What should change?"
                rows={3}
                value={note}
              />
              <div className="client-portal__actions">
                <Button
                  onClick={() => setAsking(false)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Cancel
                </Button>
                <Button
                  disabled={busy || !note.trim()}
                  onClick={() => void answer("changes")}
                  size="sm"
                  type="button"
                >
                  Send changes
                </Button>
              </div>
            </>
          ) : (
            <div className="client-portal__actions">
              <Button
                disabled={busy}
                onClick={() => setAsking(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                Ask for changes
              </Button>
              <Button
                disabled={busy || asset.status === "approved"}
                onClick={() => void answer("approve")}
                size="sm"
                type="button"
              >
                <Check aria-hidden size={14} />
                {asset.status === "approved" ? "Approved" : "Approve"}
              </Button>
            </div>
          )}
        </div>
      ) : null}
      <AssetComments
        api={commentsApi}
        asset={{
          alt: asset.title,
          height: asset.height,
          kind: asset.kind,
          url: asset.url,
          width: asset.width,
        }}
        key={round}
        onOpenCount={(openComments) => onChange({ openComments })}
      />
    </div>
  );
}

/** The client's own files, uploaded into a collection they may add to. */
function PortalUpload({
  collectionId,
  onAdded,
}: {
  collectionId: string;
  onAdded: (next: PortalCollection[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);

  const uploadOne = async (file: File) => {
    try {
      const folder = `${CLIENT_UPLOAD_PREFIX}/${collectionId}`;
      const { url } = isVideoUploadType(file.type)
        ? await uploadClip(file, undefined, folder)
        : await portfolioService.uploadImageFile(file, undefined, folder);
      onAdded(
        await clientPortalApi.add({
          collectionId,
          kind: isVideoUploadType(file.type) ? "video" : "image",
          title: file.name,
          url,
        })
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't upload ${file.name}`
      );
    } finally {
      setBusy((n) => n - 1);
    }
  };

  const take = async (files: File[]) => {
    setBusy(files.length);
    // One at a time, in order: each add returns the whole list, so the last
    // answer to arrive must be the newest.
    await files.reduce<Promise<void>>(
      (previous, file) => previous.then(() => uploadOne(file)),
      Promise.resolve()
    );
  };

  return (
    <>
      <Button
        aria-busy={busy > 0}
        onClick={() => input.current?.click()}
        size="sm"
        type="button"
        variant="outline"
      >
        <Upload aria-hidden size={14} />
        {busy > 0 ? `Uploading ${busy}…` : "Add files"}
      </Button>
      <input
        accept={UPLOAD_TYPES.join(",")}
        aria-label="Add files"
        hidden
        multiple
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          void take(files);
        }}
        ref={input}
        type="file"
      />
    </>
  );
}
