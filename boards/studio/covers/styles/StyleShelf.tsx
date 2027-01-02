import { ImageUp, Pencil } from "lucide-react";
import { type DragEvent, useEffect } from "react";
import { COVER_STYLE } from "../../../../config/coverScene";
import { brandColorsIn, colorsIn, styleIn } from "../coverSettings";
import type { CoverStudio } from "../useCoverStudio";
import { type CoverStyle, isInUse } from "./coverStyles";
import { useStylesHere } from "./useCoverStyles";
import "./styles.css";

/** The first picture among files dropped or pasted. */
export const pictureIn = (files: FileList | undefined): File | undefined =>
  [...(files ?? [])].find((file) => file.type.startsWith("image/"));

/** The usual look, in the colors set now: flat sheets, a step apart. */
function FlatLook({ studio }: { studio: CoverStudio }) {
  const { palette, values } = studio;
  const { accent, ground, main, second } = colorsIn(
    values,
    brandColorsIn(values, palette)
  );
  return (
    <svg aria-hidden viewBox="0 0 80 60">
      <rect fill={ground} height="60" width="80" />
      <path d="M16 38 40 26l24 12-24 12z" fill={second} />
      <path d="M16 29 40 17l24 12-24 12z" fill={main} />
      <path d="M34 27l10-5 6 3-10 5z" fill={accent} />
    </svg>
  );
}

function OwnStyle({
  on,
  onChange,
  onUse,
  style,
}: {
  on: boolean;
  onChange: () => void;
  onUse: () => void;
  style: CoverStyle;
}) {
  return (
    <li className="look-refs__one">
      <button
        aria-pressed={on}
        className="look-refs__open style-shelf__one"
        onClick={onUse}
        title={style.style}
        type="button"
      >
        {style.picture ? (
          <img alt="" height={60} src={style.picture} width={80} />
        ) : (
          <span aria-hidden className="style-shelf__none" />
        )}
        <span>{style.name}</span>
      </button>
      <button
        aria-label={`Change ${style.name}`}
        className="look-refs__off"
        onClick={onChange}
        title="Change its words, name or colors"
        type="button"
      >
        <Pencil aria-hidden size={11} />
      </button>
    </li>
  );
}

/** The ways of drawing there are to pick from, and a picture to add one. */
export function StyleShelf({
  onWindow,
  studio,
}: {
  /** The window is opening: what this is in gets out of its way. */
  onWindow: () => void;
  studio: CoverStudio;
}) {
  const styles = useStylesHere();
  const want = styles?.want;
  useEffect(() => want?.(), [want]);
  if (!styles) {
    return null;
  }
  const { change, pick, readFile, saved, use } = styles;
  const { values } = studio;
  const drop = (e: DragEvent) => {
    const file = pictureIn(e.dataTransfer.files);
    if (file) {
      e.preventDefault();
      onWindow();
      void readFile(file);
    }
  };
  return (
    <ul aria-label="Styles" className="look-refs style-shelf">
      <li className="look-refs__one">
        <button
          aria-pressed={styleIn(values) === COVER_STYLE}
          className="look-refs__open style-shelf__one"
          onClick={() => use(null)}
          title="The usual style"
          type="button"
        >
          <FlatLook studio={studio} />
          <span>Flat</span>
        </button>
      </li>
      {saved.map((style) => (
        <OwnStyle
          key={style.id}
          on={isInUse(values, style)}
          onChange={() => {
            onWindow();
            change(style);
          }}
          onUse={() => use(style)}
          style={style}
        />
      ))}
      <li className="look-refs__one">
        <button
          className="look-refs__add"
          onClick={() => {
            onWindow();
            pick();
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={drop}
          title="Pick, drop or paste a picture, and covers are drawn the way it is"
          type="button"
        >
          <ImageUp aria-hidden size={18} />
          <span>From a picture</span>
        </button>
      </li>
    </ul>
  );
}
