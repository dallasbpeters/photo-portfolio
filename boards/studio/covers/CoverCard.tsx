import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import PaintBrush01Icon from "@hugeicons-pro/core-stroke-standard/PaintBrush01Icon";
import RepeatIcon from "@hugeicons-pro/core-stroke-standard/RepeatIcon";
import { useState } from "react";
import { ActionButton } from "../ActionButton";
import { downloadCover } from "./coverFiles";
import { dropCover, isSvgCover, type MadeCover } from "./madeCovers";
import { coverSrc } from "./patternCovers";
import type { CoverStudio } from "./useCoverStudio";

/** Keeping a cover: where it's kept, and whether it has been. */
export interface Keeping {
  keep: (cover: MadeCover) => Promise<void>;
  kept: ReadonlySet<string>;
  /** "Save", "Add to board". */
  label: string;
}

export function KeepButton({
  cover,
  keeping,
}: {
  cover: MadeCover;
  keeping: Keeping;
}) {
  const [busy, setBusy] = useState(false);
  const kept = keeping.kept.has(cover.url);
  const keep = async () => {
    setBusy(true);
    try {
      await keeping.keep(cover);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      className="studio__button studio__button--primary"
      disabled={kept || busy}
      onClick={() => void keep()}
      type="button"
    >
      {kept ? "Saved" : keeping.label}
    </button>
  );
}

/** One cover made: the picture, and on it what is done with it most. */
export function CoverCard({
  cover,
  keeping,
  onOpen,
  studio,
}: {
  cover: MadeCover;
  keeping: Keeping;
  /** Opens it large, with everything else there is to do. */
  onOpen: () => void;
  studio: CoverStudio;
}) {
  const matching = studio.isReference(cover);
  return (
    <li className="cover-card" data-changing={studio.changing === cover}>
      <button
        aria-label={`Open: ${cover.scene || cover.asked}`}
        className="cover-card__picture"
        onClick={onOpen}
        type="button"
      >
        <img
          alt=""
          height={cover.height}
          loading="lazy"
          src={coverSrc(cover)}
          width={cover.width}
        />
      </button>
      <div className="cover-card__actions">
        <KeepButton cover={cover} keeping={keeping} />
        {cover.pattern ? (
          <ActionButton
            icon={RepeatIcon}
            label="Rearrange"
            onClick={() => studio.again(cover)}
            tip="the same drawings in a new order"
          />
        ) : (
          <>
            <ActionButton
              icon={Edit02Icon}
              label="Change"
              named
              onClick={() => studio.startChange(cover)}
              tip="say what in the bar below"
            />
            <ActionButton
              className={
                matching ? "studio__button cover-card__on" : "studio__button"
              }
              icon={PaintBrush01Icon}
              label={matching ? "Stop matching its style" : "Match its style"}
              onClick={() => studio.toggleReference(cover)}
              tip="new covers are drawn like this one"
            />
          </>
        )}
        <ActionButton
          icon={Download01Icon}
          label="Download"
          onClick={() => void downloadCover(cover)}
          tip={`${isSvgCover(cover) ? "SVG" : "PNG"}, ${cover.width}×${cover.height}`}
        />
        <ActionButton
          className="studio__button cover-card__drop"
          icon={Delete02Icon}
          label="Take it off this page"
          onClick={() => dropCover(cover.url)}
          tip="a saved copy stays where it was saved"
        />
      </div>
    </li>
  );
}
