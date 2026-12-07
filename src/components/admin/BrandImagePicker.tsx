import { Link2, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { BrandKitDoc } from "../../../config/brandKit";
import { picturesOf } from "../../boards/brand/brandPictures";
import { useImageShelf } from "../../boards/studio/imageShelf";
import { StudioImagePick } from "../../boards/studio/StudioImagePick";
import { usePhotos } from "../../hooks/usePhotos";
import { collectionsApi } from "../../services/libraryService";
import {
  boardsApi,
  type FalLibraryItem,
  falLibraryApi,
  type PinResult,
  pinterestApi,
  type UnsplashResult,
  unsplashApi,
} from "../../services/portfolioService";
import { optimizedImageSrc } from "../OptimizedImage";
import { Button } from "../ui/button";
import { PickerUpload } from "./PickerUpload";

/**
 * Where a brand's reference pictures can come from: the brand's own library
 * collection, the photo library, an Unsplash search, the fal.ai generation
 * history, or a Pinterest board or pin. Pictures from fal and Pinterest are copied into our
 * own storage first, since their links expire or can't be read back. On a
 * board (the frame designer, the Studio), every picture on that board too.
 */

type Tab =
  | "board"
  | "brand"
  | "fal"
  | "photos"
  | "pinterest"
  | "studio"
  | "unsplash";

interface Pick {
  id: string;
  label?: string;
  /** Turns the picture into a durable address of ours. */
  resolve: () => Promise<string>;
  thumb: string;
  /** For "already added": the address as it would be stored, when known. */
  url: string | null;
}

const kept = (url: string) => () => Promise.resolve(url);

/** A tile's picture: wide enough for the full-screen picker's 10rem tiles. */
const THUMB_WIDTH = 384;
const THUMB_QUALITY = 75;

function Grid({
  items,
  onPick,
  taken,
}: {
  items: Pick[];
  onPick: (p: Pick) => void;
  taken: Set<string>;
}) {
  return (
    <div className="brand-images__grid">
      {items.map((p) => {
        const added = p.url !== null && taken.has(p.url);
        return (
          <button
            aria-label={added ? "Already added" : p.label || "Add this image"}
            aria-pressed={added}
            className="brand-images__pick"
            disabled={added}
            key={p.id}
            onClick={() => onPick(p)}
            type="button"
          >
            {/* A small copy, not the original: a grid of full-size photos
                decoded at once stalls the page. */}
            <img
              alt=""
              decoding="async"
              height={96}
              loading="lazy"
              src={optimizedImageSrc(p.thumb, THUMB_WIDTH, THUMB_QUALITY)}
              width={96}
            />
          </button>
        );
      })}
    </div>
  );
}

function FalTab({
  onPick,
  taken,
}: {
  onPick: (p: Pick) => void;
  taken: Set<string>;
}) {
  const [items, setItems] = useState<FalLibraryItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetched on every mount rather than through a shared cache: the tab keeps
  // its own pages, and a cached first page would leave it holding nothing.
  const load = useCallback(async (next: number) => {
    setLoading(true);
    setError(null);
    try {
      const result = await falLibraryApi.list(next);
      setItems((was) =>
        next === 1 ? result.items : [...was, ...result.items]
      );
      setHasMore(result.hasMore);
      setPage(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read fal.ai");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1);
  }, [load]);

  const images = items.filter((i) => isImage(i));
  return (
    <>
      {error ? (
        <div className="brand-images__note">
          <span>{error}</span>
          <Button
            onClick={() => void load(1)}
            size="sm"
            type="button"
            variant="ghost"
          >
            Try again
          </Button>
        </div>
      ) : null}
      {!(error || loading || hasMore) && images.length === 0 ? (
        <p className="brand-images__note">
          Nothing generated on this fal account in the last 90 days.
        </p>
      ) : null}
      <Grid
        items={images.map((item) => ({
          id: item.id,
          resolve: () => falLibraryApi.adopt(item),
          thumb: item.previewUrl || item.url,
          url: null,
        }))}
        onPick={onPick}
        taken={taken}
      />
      {loading ? <p className="brand-images__note">Loading…</p> : null}
      {hasMore && !loading ? (
        <Button
          onClick={() => void load(page + 1)}
          size="sm"
          type="button"
          variant="ghost"
        >
          More
        </Button>
      ) : null}
    </>
  );
}

const NOT_IMAGE = /\.(mp4|webm|mov|mp3|wav)(\?|$)/i;

/** fal lists video and audio too; a missing type is taken from the address. */
const isImage = (item: FalLibraryItem) =>
  item.contentType
    ? item.contentType.startsWith("image")
    : !NOT_IMAGE.test(item.url);

function PinterestTab({
  onPick,
  onPickAll,
  taken,
}: {
  onPick: (p: Pick) => void;
  onPickAll: (ps: Pick[]) => void;
  taken: Set<string>;
}) {
  const [link, setLink] = useState("");
  const [pins, setPins] = useState<PinResult[]>([]);
  const [title, setTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const url = link.trim();
    if (!url) {
      return;
    }
    setLoading(true);
    try {
      if (url.includes("/pin/") || url.includes("pin.it/")) {
        const pin = await pinterestApi.resolve(url);
        setPins([pin]);
        setTitle(null);
      } else {
        const board = await pinterestApi.board(url);
        setPins(board.pins);
        setTitle(board.title);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't read that link");
    } finally {
      setLoading(false);
    }
  };

  const picks = pins.map((pin) => ({
    id: pin.creditUrl || pin.imageUrl,
    resolve: () => boardsApi.adopt(pin.imageUrl),
    thumb: pin.thumbUrl ?? pin.imageUrl,
    url: null,
  }));

  return (
    <>
      <form
        className="brand-images__link"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <Link2 aria-hidden size={14} />
        <input
          aria-label="Pinterest board or pin link"
          onChange={(e) => setLink(e.target.value)}
          placeholder="Pinterest board or pin link"
          type="url"
          value={link}
        />
        <button disabled={loading || !link.trim()} type="submit">
          {loading ? "Reading…" : "Load"}
        </button>
      </form>
      {pins.length === 0 && !loading ? (
        <p className="brand-images__note">
          Paste a board link to see its latest pins, or a single pin.
        </p>
      ) : null}
      {pins.length > 1 ? (
        <div className="row row--between">
          <span className="brand-kit__hint">
            {title ? `${title} · ` : ""}
            {pins.length} pins (a board's feed shows its most recent)
          </span>
          <Button
            onClick={() => onPickAll(picks)}
            type="button"
            variant="ghost"
          >
            Add all
          </Button>
        </div>
      ) : null}
      <Grid items={picks} onPick={onPick} taken={taken} />
    </>
  );
}

/**
 * Unsplash search. A photo is used from Unsplash's own address, as their
 * terms require (hotlinked, not copied), and each use is reported to them.
 */
function UnsplashTab({
  onPick,
  taken,
}: {
  onPick: (p: Pick) => void;
  taken: Set<string>;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UnsplashResult[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);

  const search = async (next: number) => {
    const q = query.trim();
    if (!q) {
      return;
    }
    setLoading(true);
    try {
      const found = await unsplashApi.searchPage(q, next);
      setResults((was) =>
        next === 1 ? found.results : [...was, ...found.results]
      );
      setHasMore(found.hasMore);
      setPage(next);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't search Unsplash");
    } finally {
      setLoading(false);
    }
  };

  const picks: Pick[] = results.map((photo) => ({
    id: photo.id,
    label: `Photo by ${photo.creditName} on Unsplash`,
    resolve: () => {
      unsplashApi.trackDownload(photo.downloadLocation);
      return Promise.resolve(photo.imageUrl);
    },
    thumb: photo.thumbUrl || photo.imageUrl,
    url: photo.imageUrl,
  }));

  return (
    <>
      <form
        className="brand-images__link"
        onSubmit={(e) => {
          e.preventDefault();
          void search(1);
        }}
      >
        <Search aria-hidden size={14} />
        <input
          aria-label="Search Unsplash"
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Unsplash"
          type="search"
          value={query}
        />
        <button disabled={loading || !query.trim()} type="submit">
          {loading && page === 0 ? "Searching…" : "Search"}
        </button>
      </form>
      {results.length === 0 && !loading ? (
        <p className="brand-images__note">
          {page === 0
            ? "Search millions of free photos from Unsplash."
            : "No photos found. Try other words."}
        </p>
      ) : null}
      <Grid items={picks} onPick={onPick} taken={taken} />
      {hasMore ? (
        <Button
          disabled={loading}
          onClick={() => void search(page + 1)}
          size="sm"
          type="button"
          variant="ghost"
        >
          {loading ? "Loading…" : "More"}
        </Button>
      ) : null}
    </>
  );
}

/** The tabs that search or read somewhere else: Unsplash, fal.ai, Pinterest. */
function OutsideTab({
  onPick,
  tab,
  taken,
}: {
  onPick: (p: Pick) => void;
  tab: Tab;
  taken: Set<string>;
}) {
  if (tab === "unsplash") {
    return <UnsplashTab onPick={onPick} taken={taken} />;
  }
  if (tab === "studio") {
    return (
      <StudioImagePick
        onPick={(url) =>
          onPick({ id: url, resolve: kept(url), thumb: url, url })
        }
      />
    );
  }
  if (tab === "fal") {
    return <FalTab onPick={onPick} taken={taken} />;
  }
  if (tab === "pinterest") {
    return (
      <PinterestTab
        onPick={onPick}
        onPickAll={(ps) => {
          for (const p of ps) {
            onPick(p);
          }
        }}
        taken={taken}
      />
    );
  }
  return null;
}

/** The tabs drawn as a grid of pictures already to hand. */
const LIBRARY_TABS = new Set<Tab>(["board", "brand", "photos"]);

/** A library tab's pictures: the brand's, the board's, or the photos. */
const picksFor = (
  tab: Tab,
  from: {
    brandDoc?: BrandKitDoc | null;
    collection: { kind: string; title?: string | null; url: string }[];
    onBoard: string[];
    photos: { id: string; originalUrl?: string | null; url: string }[];
  }
): Pick[] => {
  if (tab === "board") {
    return from.onBoard.map((url) => ({
      id: url,
      resolve: kept(url),
      thumb: url,
      url,
    }));
  }
  if (tab === "brand") {
    return picturesOf(
      from.brandDoc ?? null,
      from.collection.filter((item) => item.kind === "image")
    ).flatMap((group) =>
      group.picks.map((p) => ({
        id: p.url,
        label: p.label || group.group,
        resolve: kept(p.url),
        thumb: p.url,
        url: p.url,
      }))
    );
  }
  return from.photos.map((p) => {
    const url = p.originalUrl ?? p.url;
    return { id: p.id, resolve: kept(url), thumb: p.url, url };
  });
};

export function BrandImagePicker({
  collectionId,
  brandDoc,
  full = false,
  onAdd,
  taken,
}: {
  brandDoc?: BrandKitDoc | null;
  collectionId: string | null;
  /** Fills a near full-screen dialog (ImagePickerDialog), with larger tiles. */
  full?: boolean;
  /** Called with the durable address of each picture chosen. */
  onAdd: (url: string) => void;
  taken: Set<string>;
}) {
  const hasBrand = Boolean(brandDoc || collectionId);
  const [choice, setTab] = useState<Tab | null>(null);
  const tab = choice ?? (hasBrand ? "brand" : "photos");
  const [adding, setAdding] = useState(0);
  const { photos, isLoading: photosLoading } = usePhotos(tab === "photos");
  // Empty away from a board: the tab shows only where there are pictures.
  const onBoard = useImageShelf();
  const { data: collection, isLoading: brandLoading } = useSWR(
    tab === "brand" && collectionId ? ["collection", collectionId] : null,
    () => collectionsApi.get(collectionId as string)
  );

  const pick = async (p: Pick) => {
    setAdding((n) => n + 1);
    try {
      onAdd(await p.resolve());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add that picture");
    } finally {
      setAdding((n) => n - 1);
    }
  };

  const tabs: [Tab, string][] = [
    ...(hasBrand ? ([["brand", "Brand library"]] as [Tab, string][]) : []),
    ...(onBoard.length > 0
      ? ([["board", "This board"]] as [Tab, string][])
      : []),
    ["photos", "Photos"],
    ["unsplash", "Unsplash"],
    ["studio", "Studio"],
    ["fal", "fal.ai"],
    ["pinterest", "Pinterest"],
  ];

  const libraryPicks = picksFor(tab, {
    brandDoc,
    collection: collection?.items ?? [],
    onBoard,
    photos,
  });
  const libraryLoading = tab === "brand" ? brandLoading : photosLoading;

  return (
    <PickerUpload onUploaded={onAdd}>
      {(upload) => (
        <div
          className={[
            "brand-images__picker",
            full ? "brand-images__picker--full" : null,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className="brand-images__tabs">
            {tabs.map(([id, label]) => (
              <button
                aria-pressed={tab === id}
                key={id}
                onClick={() => setTab(id)}
                type="button"
              >
                {label}
              </button>
            ))}
            {upload}
            {adding > 0 ? (
              <span className="brand-kit__hint">Adding {adding}…</span>
            ) : null}
          </div>
          <OutsideTab onPick={(p) => void pick(p)} tab={tab} taken={taken} />
          {LIBRARY_TABS.has(tab) ? (
            <>
              {libraryLoading ? (
                <p className="brand-kit__hint">Loading…</p>
              ) : null}
              {!libraryLoading && libraryPicks.length === 0 ? (
                <p className="brand-kit__hint">Nothing here yet.</p>
              ) : null}
              <Grid
                items={libraryPicks}
                onPick={(p) => void pick(p)}
                taken={taken}
              />
            </>
          ) : null}
        </div>
      )}
    </PickerUpload>
  );
}
