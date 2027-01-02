import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import PaintBrush01Icon from "@hugeicons-pro/core-stroke-standard/PaintBrush01Icon";
import RepeatIcon from "@hugeicons-pro/core-stroke-standard/RepeatIcon";
import SentIcon from "@hugeicons-pro/core-stroke-standard/SentIcon";
import TextIcon from "@hugeicons-pro/core-stroke-standard/TextIcon";
import { useState } from "react";
import { ActionButton } from "../ActionButton";
import { downloadCover } from "./coverFiles";
import { dropCover, isSvgCover, type MadeCover } from "./madeCovers";
import { coverSrc } from "./patternCovers";
import { hasPictureInside } from "./themes/pictureInside";
import { useEditing } from "./themes/useEditing";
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

/** What is done with a cover most, on its picture. */
function Actions({
  cover,
  keeping,
  onSend,
  studio,
}: {
  cover: MadeCover;
  keeping: Keeping;
  onSend: () => void;
  studio: CoverStudio;
}) {
  const matching = studio.isReference(cover);
  const { addWords, edit } = useEditing(cover);
  return (
    <div className="cover-card__actions">
      <KeepButton cover={cover} keeping={keeping} />
      {edit ? (
        <ActionButton
          icon={TextIcon}
          label="Edit"
          named
          onClick={edit}
          tip="its words, picture and shapes"
        />
      ) : null}
      {addWords ? (
        <ActionButton
          icon={TextIcon}
          label="Add words"
          onClick={addWords}
          tip="sets it in a theme, with words you can edit"
        />
      ) : null}
      {cover.pattern ? (
        <ActionButton
          icon={RepeatIcon}
          label="Rearrange"
          onClick={() => studio.again(cover)}
          tip="the same drawings in a new order"
        />
      ) : null}
      {hasPictureInside(cover) ? (
        <ActionButton
          icon={Edit02Icon}
          label="Change the picture"
          onClick={() => studio.startChange(cover)}
          tip="say what in the box above, or add a picture to go by"
        />
      ) : null}
      {cover.pattern || cover.design ? null : (
        <>
          <ActionButton
            icon={Edit02Icon}
            label="Change"
            onClick={() => studio.startChange(cover)}
            tip="say what in the box above, or add a picture to go by"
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
        icon={SentIcon}
        label="Send to Social posts"
        onClick={onSend}
        tip="as a draft, at each network's size"
      />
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
  );
}

/** What has been done with it, where there is no button to say so. */
function Marks({ kept, matching }: { kept: boolean; matching: boolean }) {
  if (!(kept || matching)) {
    return null;
  }
  return (
    <p className="cover-card__marks">
      {kept ? <span>Saved</span> : null}
      {matching ? <span>Matching its style</span> : null}
    </p>
  );
}

/** One cover made: the picture, and on it what is done with it most. */
export function CoverCard({
  cover,
  keeping,
  onOpen,
  onSend,
  phone = false,
  studio,
}: {
  cover: MadeCover;
  keeping: Keeping;
  /** Opens it large, with everything else there is to do. */
  onOpen: () => void;
  /** Opens where it is sent to a brand's Social posts. */
  onSend: () => void;
  /** The picture alone: a tap opens it, with its buttons. */
  phone?: boolean;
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
      {phone ? (
        <Marks kept={keeping.kept.has(cover.url)} matching={matching} />
      ) : (
        <Actions
          cover={cover}
          keeping={keeping}
          onSend={onSend}
          studio={studio}
        />
      )}
    </li>
  );
}
