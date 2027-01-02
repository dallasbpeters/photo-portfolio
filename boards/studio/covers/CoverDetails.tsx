import type { ReactNode } from "react";
import { coverModel } from "../../../config/coverModels";
import { coverSize } from "../../../config/coverScene";
import { KeepButton, type Keeping } from "./CoverCard";
import { CoverWindow } from "./CoverWindow";
import { downloadCover } from "./coverFiles";
import { dropCover, isSvgCover, type MadeCover } from "./madeCovers";
import { coverSrc } from "./patternCovers";
import { PrintCover } from "./posts/PrintCover";
import { sizeName } from "./SizePicker";
import { drawnAt } from "./themes/coverDesign";
import { hasPictureInside } from "./themes/pictureInside";
import { useEditing } from "./themes/useEditing";
import type { CoverStudio } from "./useCoverStudio";

/** "PNG, 2560×1440". A poster's file is drawn smaller than it is printed. */
const fileLine = (cover: MadeCover): string => {
  const { h, w } = cover.design
    ? drawnAt(cover)
    : { h: cover.height, w: cover.width };
  return `${isSvgCover(cover) ? "SVG" : "PNG"}, ${w}×${h}`;
};

/** What a cover came from: its scene and model, or that it is a pattern. */
function Made({ cover }: { cover: MadeCover }) {
  const madeFor = cover.size ? coverSize(cover.size) : null;
  return (
    <dl className="cover-details__facts">
      {cover.scene ? (
        <div>
          <dt>The scene</dt>
          <dd>{cover.scene}</dd>
        </div>
      ) : null}
      {cover.asked === cover.scene ? null : (
        <div>
          <dt>{cover.pattern ? "Made as" : "Asked for"}</dt>
          <dd>{cover.asked}</dd>
        </div>
      )}
      {cover.model ? (
        <div>
          <dt>Drawn by</dt>
          <dd>{coverModel(cover.model).label}</dd>
        </div>
      ) : null}
      <div>
        <dt>File</dt>
        <dd>{fileLine(cover)}</dd>
      </div>
      {madeFor ? (
        <div>
          <dt>Made for</dt>
          <dd>{sizeName(madeFor)}</dd>
        </div>
      ) : null}
    </dl>
  );
}

/** One cover, large, with what it came from and all that can be done with it. */
export function CoverDetails({
  cover,
  keeping,
  onClose,
  onSend,
  saveTo,
  studio,
}: {
  cover: MadeCover | null;
  keeping: Keeping;
  onClose: () => void;
  /** Opens where it is sent to a brand's Social posts. */
  onSend: (cover: MadeCover) => void;
  saveTo?: ReactNode;
  studio: CoverStudio;
}) {
  const { addWords, edit, reuse } = useEditing(cover);
  if (!cover) {
    return null;
  }
  /** Something the bar or the page shows next, so this gets out of the way. */
  const then = (act: () => void) => () => {
    onClose();
    act();
  };
  const busy = studio.waiting > 0;
  return (
    <CoverWindow
      onOpenChange={(open) => (open ? undefined : onClose())}
      open
      title={cover.pattern ? "Pattern" : "Cover"}
    >
      <div className="cover-details">
        <div className="cover-details__picture">
          <img
            alt={cover.scene || cover.asked}
            height={cover.height}
            src={coverSrc(cover)}
            width={cover.width}
          />
        </div>
        <div className="cover-details__side">
          {saveTo}
          <div className="cover-details__actions">
            <KeepButton cover={cover} keeping={keeping} />
            <button
              className="studio__button"
              onClick={then(() => onSend(cover))}
              title="As a draft, at each network's size"
              type="button"
            >
              Send to Social posts
            </button>
            <button
              className="studio__button"
              onClick={() => void downloadCover(cover)}
              type="button"
            >
              Download {isSvgCover(cover) ? "SVG" : "PNG"}
            </button>
            {isSvgCover(cover) ? (
              <button
                className="studio__button"
                onClick={() => void downloadCover(cover, true)}
                type="button"
              >
                Download PNG
              </button>
            ) : null}
          </div>
          <PrintCover cover={cover} studio={studio} />
          <Made cover={cover} />
          <div className="cover-details__actions">
            {edit ? (
              <button
                className="studio__button"
                onClick={then(edit)}
                title="Every word, shape and picture on it, in the frame editor"
                type="button"
              >
                Edit the cover
              </button>
            ) : null}
            {reuse ? (
              <button
                className="studio__button"
                onClick={then(reuse)}
                title="Its words and picture go back in the box above"
                type="button"
              >
                New version
              </button>
            ) : null}
            {addWords ? (
              <button
                className="studio__button"
                onClick={then(addWords)}
                title="Sets it in a theme, with words you can edit"
                type="button"
              >
                Add words
              </button>
            ) : null}
            {hasPictureInside(cover) ? (
              <button
                className="studio__button"
                onClick={then(() => studio.startChange(cover))}
                title="In words, or by a picture to go by"
                type="button"
              >
                Change the picture
              </button>
            ) : null}
            {cover.pattern || cover.design ? null : (
              <>
                <button
                  className="studio__button"
                  onClick={then(() => studio.startChange(cover))}
                  title="In words, or by a picture to go by"
                  type="button"
                >
                  Change something
                </button>
                <button
                  aria-pressed={studio.isReference(cover)}
                  className="studio__button"
                  onClick={() => studio.toggleReference(cover)}
                  type="button"
                >
                  {studio.isReference(cover)
                    ? "Matching its style"
                    : "Match its style"}
                </button>
              </>
            )}
            {cover.pattern || cover.scene ? (
              <>
                <button
                  className="studio__button"
                  disabled={busy && !cover.pattern}
                  onClick={then(() => studio.again(cover))}
                  title="In the size and colors set now"
                  type="button"
                >
                  {cover.pattern ? "Rearrange" : "Draw this scene again"}
                </button>
                <button
                  className="studio__button"
                  onClick={then(() => studio.edit(cover))}
                  type="button"
                >
                  {cover.pattern ? "Use its settings" : "Edit the scene"}
                </button>
              </>
            ) : null}
          </div>
          <div className="cover-details__actions">
            {cover.pattern ? null : (
              <a
                className="studio__button"
                href={cover.url}
                rel="noopener"
                target="_blank"
              >
                Open the file
              </a>
            )}
            <button
              className="studio__button"
              onClick={then(() => dropCover(cover.url))}
              title="A saved copy stays where it was saved"
              type="button"
            >
              Take it off this page
            </button>
          </div>
        </div>
      </div>
    </CoverWindow>
  );
}
