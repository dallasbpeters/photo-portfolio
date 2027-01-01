import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import RepeatIcon from "@hugeicons-pro/core-stroke-standard/RepeatIcon";
import { type FormEvent, useState } from "react";
import { coverModel } from "../../../config/coverModels";
import { ActionButton } from "../ActionButton";
import { isSvgCover, type MadeCover } from "./madeCovers";

/** Asking for one change to a cover that is nearly right. */
function ChangeForm({
  busy,
  cost,
  onChange,
}: {
  busy: boolean;
  cost: string;
  onChange: (words: string) => void;
}) {
  const [words, setWords] = useState("");
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const asked = words.trim();
    if (asked) {
      onChange(asked);
      setWords("");
    }
  };
  return (
    <form className="cover-card__change" onSubmit={send}>
      <input
        aria-label="What to change"
        className="studio__input"
        maxLength={400}
        onChange={(e) => setWords(e.target.value)}
        placeholder="Change something: make the hand smaller"
        type="text"
        value={words}
      />
      <button
        className="studio__button"
        disabled={busy || !words.trim()}
        title={`Draws a new version, ${cost}. This one stays.`}
        type="submit"
      >
        Change
      </button>
    </form>
  );
}

/** One cover that was made: the picture, then what can be done with it. */
export function CoverCard({
  busy,
  changeCost,
  cover,
  kept,
  keepLabel,
  matching,
  onAgain,
  onChange,
  onDownload,
  onDownloadPng,
  onDrop,
  onEditScene,
  onKeep,
  onMatch,
}: {
  /** Covers are being drawn: nothing else is started meanwhile. */
  busy: boolean;
  changeCost: string;
  cover: MadeCover;
  kept: boolean;
  keepLabel: string;
  /** It is one of the references new covers are drawn like. */
  matching: boolean;
  /** Draws the same scene once more. */
  onAgain: () => void;
  onChange: (words: string) => void;
  onDownload: () => void;
  /** An SVG cover as a PNG too, for where SVG won't do. */
  onDownloadPng?: () => void;
  onDrop: () => void;
  /** Puts its scene in the box, to be edited. */
  onEditScene: () => void;
  onKeep: () => Promise<void>;
  onMatch: () => void;
}) {
  const [keeping, setKeeping] = useState(false);
  const keepWords = kept ? "Saved" : keepLabel;
  const keep = async () => {
    setKeeping(true);
    try {
      await onKeep();
    } finally {
      setKeeping(false);
    }
  };
  return (
    <li className="cover-card">
      <a
        className="cover-card__picture"
        href={cover.url}
        rel="noopener"
        target="_blank"
        title="Open it full size"
      >
        <img
          alt={cover.scene || cover.asked}
          height={cover.height}
          loading="lazy"
          src={cover.url}
          width={cover.width}
        />
      </a>
      <div className="cover-card__actions">
        <button
          className="studio__button studio__button--primary"
          disabled={kept || keeping}
          onClick={() => void keep()}
          type="button"
        >
          {keepWords}
        </button>
        <ActionButton
          icon={Download01Icon}
          label="Download"
          onClick={onDownload}
          tip={`${isSvgCover(cover) ? "SVG" : "PNG"}, ${cover.width}×${cover.height}`}
        />
        {onDownloadPng ? (
          <button
            className="studio__button"
            onClick={onDownloadPng}
            title={`The same cover as a PNG, ${cover.width}×${cover.height}`}
            type="button"
          >
            PNG
          </button>
        ) : null}
        {cover.scene && !busy ? (
          <ActionButton
            icon={RepeatIcon}
            label="Draw this scene again"
            onClick={onAgain}
            tip="in the size and colors set now"
          />
        ) : null}
        <button
          aria-label="Draw new covers like this one"
          aria-pressed={matching}
          className="studio__button cover-card__match"
          onClick={onMatch}
          title="New covers take this one's drawing style"
          type="button"
        >
          {matching ? "Matching style" : "Match style"}
        </button>
        <ActionButton
          className="studio__button cover-card__drop"
          icon={Delete02Icon}
          label="Take it off this list"
          onClick={onDrop}
          tip="a saved copy stays where it was saved"
        />
      </div>
      <ChangeForm busy={busy} cost={changeCost} onChange={onChange} />
      {cover.scene ? (
        <details className="cover-card__scene">
          <summary>The scene</summary>
          <p>{cover.scene}</p>
          {cover.model ? <p>Drawn by {coverModel(cover.model).label}</p> : null}
          <button
            className="studio__button"
            onClick={onEditScene}
            type="button"
          >
            Edit the scene
          </button>
        </details>
      ) : null}
    </li>
  );
}
