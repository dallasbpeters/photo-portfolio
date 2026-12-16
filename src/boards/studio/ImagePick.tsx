import { Crosshair, Frame, ImageUp, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useCollectionImages } from "../../hooks/useCollectionImages";
import { useCollections } from "../../hooks/useCollections";
import { useActiveBrand } from "../brand/ActiveBrand";
import { hideFromShelf, restoreShelf, useShelf } from "./imageShelf";
import { useKitShelf } from "./kitShelf";

/** Where the grid's pictures come from: the board, the brand's logos, or a collection's id. */
const BOARD = "board";
const LOGOS = "brand-logos";

/**
 * Choosing a picture for a Studio tool: one just generated, one on the board,
 * one in a collection, or an upload. Whatever is chosen arrives as a local object URL, so a tool
 * can read its pixels without the canvas refusing a picture from another site.
 */

/** The frame editor's layers, drawn as a picture on demand. */
export interface FromFrame {
  /** "Selection (3)" or "Whole frame". */
  label: string;
  take: () => Promise<Blob>;
  /** The selection where it sits in the frame (the picture is the frame's size). */
  takeInPlace?: () => Promise<Blob>;
}

const toLocal = async (url: string): Promise<string> => {
  if (url.startsWith("blob:") || url.startsWith("data:")) {
    return url;
  }
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) {
    throw new Error("That picture couldn't be loaded");
  }
  return URL.createObjectURL(await res.blob());
};

/**
 * Where the pictures come from, each a button in plain sight: the board, the
 * brand kit (its images, library and logos), and every collection by name,
 * with how many it holds.
 */
function SourceSelect({
  collections,
  from,
  hasLogos,
  onChange,
}: {
  collections: { id: string; itemCount?: number; name: string }[];
  from: string;
  hasLogos: boolean;
  onChange: (next: string) => void;
}) {
  if (collections.length === 0 && !hasLogos) {
    return null;
  }
  const items = [
    { label: "Board", value: BOARD },
    ...(hasLogos ? [{ label: "Brand kit", value: LOGOS }] : []),
    ...collections.map((c) => ({
      label: c.itemCount === undefined ? c.name : `${c.name} · ${c.itemCount}`,
      value: c.id,
    })),
  ];
  return (
    <fieldset aria-label="Pictures from" className="studio-pick__sources">
      {items.map((item) => (
        <button
          aria-pressed={from === item.value}
          className="studio-pick__source"
          key={item.value}
          onClick={() => onChange(item.value)}
          type="button"
        >
          {item.label}
        </button>
      ))}
    </fieldset>
  );
}

export function ImagePick({
  current,
  selectedImage,
  fromFrame,
  label,
  onPick,
}: {
  fromFrame?: FromFrame;
  /** The image node currently selected on the board. */
  selectedImage?: string | null;
  /** The picture in use, shown first and marked. */
  current?: string | null;
  label: string;
  /**
   * A local URL for the chosen picture, and the address it came from when it
   * has one that lasts (a board picture; not an upload from this computer).
   */
  onPick: (url: string, source?: string, inPlace?: boolean) => void;
}) {
  const { hidden, urls: board } = useShelf();
  // A client has no board and no collections here: only the brand's pictures.
  const client = Boolean(useActiveBrand()?.client);
  const { collections } = useCollections(!client);
  const [from, setFrom] = useState(client ? LOGOS : BOARD);
  const kit = useKitShelf(from === LOGOS);
  const { images: saved, isLoading: savedLoading } = useCollectionImages(
    from === BOARD || from === LOGOS ? null : from
  );
  const inCollection = from !== BOARD;
  let shelf = board;
  if (from === LOGOS) {
    shelf = kit.urls;
  } else if (inCollection) {
    shelf = saved.map((item) => item.url);
  }
  const [chosen, setChosen] = useState<string | null>(null);
  // Every picture, in one row that scrolls sideways (Studio.css).
  const shown = shelf;

  /**
   * The selection in the frame, as it is right now: draw it, pick it. Taken
   * again each time it's pressed, so it follows whatever is selected.
   */
  const takeFrame = async (inPlace = false) => {
    const take = inPlace ? fromFrame?.takeInPlace : fromFrame?.take;
    if (!take) {
      return;
    }
    try {
      const blob = await take();
      setChosen(inPlace ? "in-place" : "frame");
      onPick(URL.createObjectURL(blob), undefined, inPlace);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the frame");
    }
  };

  const pick = async (url: string) => {
    try {
      setChosen(url);
      onPick(await toLocal(url), url.startsWith("http") ? url : undefined);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load it");
    }
  };

  return (
    <div className="studio__field studio-pick">
      <span>{label}</span>
      {client ? null : (
        <SourceSelect
          collections={collections}
          from={from}
          hasLogos={kit.has}
          onChange={setFrom}
        />
      )}
      <div className="studio-pick__grid">
        <label className="studio-pick__upload" title="Upload a picture">
          {current && !chosen ? (
            <img alt="" height={48} src={current} width={48} />
          ) : (
            <ImageUp aria-hidden size={16} />
          )}
          <input
            accept="image/*"
            aria-label="Upload a picture"
            className="studio__file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setChosen(null);
                onPick(URL.createObjectURL(file));
              }
            }}
            type="file"
          />
        </label>
        {selectedImage ? (
          <button
            aria-label="Use the selected canvas image"
            aria-pressed={chosen === selectedImage}
            className="studio-pick__item studio-pick__selected"
            onClick={() => void pick(selectedImage)}
            title="Use the image selected on the canvas"
            type="button"
          >
            <img
              alt=""
              height={48}
              loading="lazy"
              src={selectedImage}
              width={48}
            />
            <small>Selected</small>
          </button>
        ) : null}
        {fromFrame ? (
          <button
            aria-label={`Use the frame: ${fromFrame.label}`}
            aria-pressed={chosen === "frame"}
            className="studio-pick__item studio-pick__frame"
            onClick={() => void takeFrame()}
            title={`${fromFrame.label}: draws it now and uses it. Press again after changing the selection.`}
            type="button"
          >
            <Frame aria-hidden size={16} />
            <small>{fromFrame.label}</small>
          </button>
        ) : null}
        {fromFrame?.takeInPlace ? (
          <button
            aria-label="Use the selection where it sits in the frame"
            aria-pressed={chosen === "in-place"}
            className="studio-pick__item studio-pick__frame"
            onClick={() => void takeFrame(true)}
            title="The selection where it sits in the frame: the picture is the frame's size, and it goes back over the frame in exactly that place."
            type="button"
          >
            <Crosshair aria-hidden size={16} />
            <small>In place</small>
          </button>
        ) : null}
        {shown.map((url) => (
          <span className="studio-pick__slot" key={url}>
            <button
              aria-label="Use this picture"
              aria-pressed={chosen === url}
              className="studio-pick__item"
              onClick={() => void pick(url)}
              type="button"
            >
              <img alt="" height={48} loading="lazy" src={url} width={48} />
            </button>
            {from === LOGOS && kit.removable(url) ? (
              <button
                aria-label="Remove this picture from the brand kit"
                className="studio-pick__remove"
                onClick={() =>
                  void kit
                    .remove(url)
                    .catch((e: unknown) =>
                      toast.error(
                        e instanceof Error ? e.message : "Couldn't remove it"
                      )
                    )
                }
                title="Remove it from the brand kit"
                type="button"
              >
                <X aria-hidden size={10} />
              </button>
            ) : null}
            {inCollection ? null : (
              <button
                aria-label="Take this picture off the list"
                className="studio-pick__remove"
                onClick={() => hideFromShelf(url)}
                title="Take it off this list (nothing is deleted)"
                type="button"
              >
                <X aria-hidden size={10} />
              </button>
            )}
          </span>
        ))}
      </div>
      {hidden > 0 && !inCollection ? (
        <button
          className="studio-pick__more"
          onClick={restoreShelf}
          title="Put back the pictures taken off this list"
          type="button"
        >
          Show {hidden} hidden
        </button>
      ) : null}
      {shelf.length === 0 && !(inCollection && savedLoading) ? (
        <small className="studio-pick__empty">
          {inCollection
            ? "No pictures in this collection."
            : "Pictures you generate or place on the board show up here."}
        </small>
      ) : null}
    </div>
  );
}
