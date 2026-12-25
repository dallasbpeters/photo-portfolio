import { Download, Heart } from "lucide-react";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useParams } from "@/lib/nextRouterCompat";
import { optimizedImageSrc } from "../../components/OptimizedImage";
import type { Gallery, GalleryItem, GalleryLocked } from "../../config/gallery";
import { galleryApi } from "../../services/galleryService";
import { GalleryViewer } from "./gallery/GalleryViewer";
import { downloadZip } from "./gallery/zipDownload";
import "./GalleryPage.css";

/**
 * A client gallery, as the client opens it from the link they were sent:
 * the photos of one collection, a heart on each to mark favorites, the
 * originals to download when the owner allows it, and one button that sends
 * the favorites back. No sign-in: the link's token is the key, a password
 * when the owner set one, and the owner can turn the link off or let it
 * expire (api/_lib/galleries.ts).
 *
 * Dark, like a published board and a social pack: the client came to look
 * at pictures.
 */

type Show = "all" | "favorites";

const dateOf = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function Unlock({
  onOpen,
  title,
}: {
  onOpen: (pw: string) => Promise<void>;
  title: string;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onOpen(password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That isn't the password");
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="gallery-page gallery-page--center board-fixed">
      <form className="gallery-page__lock" onSubmit={submit}>
        <h1 className="gallery-page__title">{title || "Private gallery"}</h1>
        <p className="gallery-page__hint">
          Enter the password you were sent to see these photos.
        </p>
        <label className="gallery-page__field">
          <span>Password</span>
          <input
            autoComplete="current-password"
            autoFocus
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            value={password}
          />
        </label>
        {error ? (
          <p className="gallery-page__error" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="gallery-page__primary"
          disabled={busy || !password}
          type="submit"
        >
          {busy ? "Opening…" : "Open gallery"}
        </button>
      </form>
    </main>
  );
}

function SendFavorites({
  count,
  gallery,
  onSent,
  token,
}: {
  count: number;
  gallery: Gallery;
  onSent: (submittedAt: string) => void;
  token: string;
}) {
  const [name, setName] = useState(gallery.clientName ?? "");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  // Opened from the button held at the foot of a phone's screen: bring it up.
  useEffect(() => {
    form.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { submittedAt } = await galleryApi.submit(token, {
        email,
        name,
        note,
      });
      onSent(submittedAt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn't send your favorites"
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="gallery-page__send" onSubmit={submit} ref={form}>
      <label className="gallery-page__field">
        <span>Your name</span>
        <input
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
          value={name}
        />
      </label>
      <label className="gallery-page__field">
        <span>Email, for a reply</span>
        <input
          autoComplete="email"
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          value={email}
        />
      </label>
      <label className="gallery-page__field gallery-page__field--wide">
        <span>Anything to add</span>
        <textarea
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          value={note}
        />
      </label>
      {error ? (
        <p className="gallery-page__error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        className="gallery-page__primary"
        disabled={busy || count === 0}
        type="submit"
      >
        {busy
          ? "Sending…"
          : `Send ${count} ${count === 1 ? "favorite" : "favorites"}`}
      </button>
    </form>
  );
}

function Tile({
  item,
  onOpen,
  onPick,
  picked,
}: {
  item: GalleryItem;
  onOpen: () => void;
  onPick: () => void;
  picked: boolean;
}) {
  return (
    <li className="gallery-tile">
      <button className="gallery-tile__open" onClick={onOpen} type="button">
        {item.kind === "video" ? (
          <video muted preload="metadata" src={`${item.url}#t=0.1`}>
            <track kind="captions" />
          </video>
        ) : (
          <img
            alt={item.alt ?? item.title ?? ""}
            decoding="async"
            height={item.height ?? undefined}
            loading="lazy"
            src={optimizedImageSrc(item.url, 640, 80)}
            width={item.width ?? undefined}
          />
        )}
      </button>
      <button
        aria-label={picked ? "Remove from favorites" : "Add to favorites"}
        aria-pressed={picked}
        className="gallery-tile__pick"
        onClick={onPick}
        type="button"
      >
        <Heart aria-hidden fill={picked ? "currentColor" : "none"} size={18} />
      </button>
    </li>
  );
}

export function GalleryPage() {
  const { token = "" } = useParams();
  const [gallery, setGallery] = useState<Gallery | GalleryLocked | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const found = await galleryApi.get(token);
      setGallery(found);
      document.title = found.title;
    } catch (e) {
      setError(e instanceof Error ? e.message : "This link isn't available");
    }
  }, [token]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  if (error) {
    return (
      <main className="gallery-page gallery-page--center board-fixed">
        <p>{error}</p>
        <p className="gallery-page__hint">
          The link may have expired or been turned off. Ask whoever sent it for
          a new one.
        </p>
      </main>
    );
  }
  if (!gallery) {
    return (
      <main
        aria-busy
        className="gallery-page gallery-page--center board-fixed"
      />
    );
  }
  if ("locked" in gallery) {
    return (
      <Unlock
        onOpen={async (pw) => {
          await galleryApi.unlock(token, pw);
          await load();
        }}
        title={gallery.title}
      />
    );
  }
  return <GalleryView initial={gallery} token={token} />;
}

function GalleryView({ initial, token }: { initial: Gallery; token: string }) {
  const [g, setG] = useState(initial);
  const [show, setShow] = useState<Show>("all");
  const [open, setOpen] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [zipping, setZipping] = useState<string | null>(null);
  const picks = new Set(g.picks);

  // Only the newest answer is applied: a slow reply to an earlier tap must
  // not undo a later one.
  const pickSeq = useRef(0);
  const pick = async (item: GalleryItem) => {
    const was = g.picks.includes(item.id);
    const toggle = (ids: string[], on: boolean) =>
      on
        ? [...ids.filter((id) => id !== item.id), item.id]
        : ids.filter((id) => id !== item.id);
    setG((cur) => ({ ...cur, picks: toggle(cur.picks, !was) }));
    pickSeq.current += 1;
    const seq = pickSeq.current;
    try {
      const { picks: saved } = await galleryApi.pick(token, item.id, !was);
      if (seq === pickSeq.current) {
        setG((cur) => ({ ...cur, picks: saved }));
        setNotice(null);
      }
    } catch (e) {
      setG((cur) => ({ ...cur, picks: toggle(cur.picks, was) }));
      setNotice(e instanceof Error ? e.message : "Couldn't save that");
    }
  };

  const shown =
    show === "favorites" ? g.items.filter((i) => picks.has(i.id)) : g.items;
  const limit = g.pickLimit;
  const zip = async (items: GalleryItem[], name: string) => {
    setZipping(`Preparing 0 of ${items.length}…`);
    const missed = await downloadZip(name, items, (done, total) =>
      setZipping(`Preparing ${done} of ${total}…`)
    );
    setZipping(null);
    setNotice(
      missed > 0
        ? `${missed} couldn't be downloaded. Try those one at a time.`
        : null
    );
  };

  return (
    <main className="gallery-page board-fixed">
      <header className="gallery-page__bar">
        <div className="gallery-page__identity">
          <h1 className="gallery-page__title">{g.title}</h1>
          <p className="gallery-page__meta">
            {g.items.length} {g.items.length === 1 ? "photo" : "photos"}
            {g.expiresAt ? ` · Open until ${dateOf(g.expiresAt)}` : ""}
          </p>
        </div>
        <fieldset className="gallery-page__views">
          <legend className="gallery-page__legend">Show</legend>
          <button
            aria-pressed={show === "all"}
            className="gallery-page__view"
            onClick={() => setShow("all")}
            type="button"
          >
            All
          </button>
          <button
            aria-pressed={show === "favorites"}
            className="gallery-page__view"
            onClick={() => setShow("favorites")}
            type="button"
          >
            Favorites {picks.size}
            {limit ? ` of ${limit}` : ""}
          </button>
        </fieldset>
        {g.allowDownloads ? (
          <button
            className="gallery-page__secondary"
            disabled={zipping !== null || shown.length === 0}
            onClick={() =>
              zip(
                shown,
                show === "favorites" ? `${g.title} favorites` : g.title
              )
            }
            type="button"
          >
            <Download aria-hidden size={14} />
            {zipping ??
              (show === "favorites" ? "Download favorites" : "Download all")}
          </button>
        ) : null}
        <button
          aria-expanded={sending}
          className="gallery-page__primary"
          onClick={() => setSending((s) => !s)}
          type="button"
        >
          Send favorites
        </button>
      </header>

      {notice ? (
        <p className="gallery-page__notice" role="status">
          {notice}
        </p>
      ) : null}

      {sending ? (
        <SendFavorites
          count={picks.size}
          gallery={g}
          onSent={(submittedAt) => {
            setG((cur) => ({ ...cur, submittedAt }));
            setSending(false);
            setNotice(
              "Sent. You can still change your favorites here; send them again when you do."
            );
          }}
          token={token}
        />
      ) : null}

      {g.message ? <p className="gallery-page__message">{g.message}</p> : null}
      {limit ? (
        <p className="gallery-page__hint">
          Choose up to {limit} favorites with the heart on each photo.
        </p>
      ) : null}

      {shown.length === 0 ? (
        <div className="gallery-page__empty">
          {show === "favorites" ? (
            <>
              <p>No favorites yet. Tap the heart on a photo to add it.</p>
              <button
                className="gallery-page__secondary"
                onClick={() => setShow("all")}
                type="button"
              >
                Show all photos
              </button>
            </>
          ) : (
            <p>There are no photos in this gallery yet.</p>
          )}
        </div>
      ) : (
        <ul className="gallery-page__grid">
          {shown.map((item, i) => (
            <Tile
              item={item}
              key={item.id}
              onOpen={() => setOpen(i)}
              onPick={() => pick(item)}
              picked={picks.has(item.id)}
            />
          ))}
        </ul>
      )}

      {open === null || shown.length === 0 ? null : (
        <GalleryViewer
          allowDownloads={g.allowDownloads}
          index={Math.min(open, shown.length - 1)}
          items={shown}
          onClose={() => setOpen(null)}
          onPick={pick}
          onStep={setOpen}
          picked={(id) => picks.has(id)}
        />
      )}
    </main>
  );
}
