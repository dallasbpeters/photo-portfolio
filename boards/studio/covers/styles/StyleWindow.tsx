import { type DragEvent, useEffect } from "react";
import { Segmented } from "../../../../components/admin/Segmented";
import {
  type CoverColors,
  MAX_COVER_STYLE,
} from "../../../../config/coverScene";
import { CoverWindow } from "../CoverWindow";
import { brandColorsIn, COLOR_PARTS, colorsIn } from "../coverSettings";
import { PictureShelves, UploadButton } from "../PictureShelves";
import type { CoverStudio } from "../useCoverStudio";
import type { CoverStyle } from "./coverStyles";
import { pictureIn } from "./StyleShelf";
import { type CoverStyles, useStylesHere } from "./useCoverStyles";
import "./styles.css";

/**
 * Where a style is made from a picture. First the picture: from the library,
 * from this computer, dropped or pasted. Then what was read from it, beside
 * the picture, to change, use and save.
 */

function PickPicture({ styles }: { styles: CoverStyles }) {
  return (
    <div className="cover-refs">
      <PictureShelves onPick={(url) => void styles.read(url)} />
      <div className="cover-refs__foot">
        <p className="cover-refs__hint">
          Pick a picture, or drop or paste one here. How it is drawn becomes the
          style. What it shows stays out. Each reading costs under a cent.
        </p>
        <div className="cover-refs__done">
          <UploadButton onStored={(url) => void styles.read(url)} />
        </div>
      </div>
    </div>
  );
}

function Swatches({ colors }: { colors: CoverColors }) {
  return (
    <span aria-hidden className="style-words__swatches">
      {COLOR_PARTS.map(({ key }) => (
        <span key={key} style={{ background: colors[key] }} />
      ))}
    </span>
  );
}

/** What was read, to change, use and save. */
function Words({
  setStyle,
  studio,
  style,
  styles,
}: {
  setStyle: (style: CoverStyle) => void;
  studio: CoverStudio;
  style: CoverStyle;
  styles: CoverStyles;
}) {
  const { palette, values } = studio;
  const brands = colorsIn(
    { ...values, accent: "", ground: "", main: "", second: "" },
    brandColorsIn(values, palette)
  );
  const empty = style.style.trim() === "";
  return (
    <div className="style-words__side">
      <label className="style-words__field">
        <span>Name</span>
        <input
          className="studio__input"
          maxLength={60}
          onChange={(e) => setStyle({ ...style, name: e.target.value })}
          value={style.name}
        />
      </label>
      <label className="style-words__field">
        <span>How it is drawn</span>
        <textarea
          className="studio__input studio__input--lines"
          maxLength={MAX_COVER_STYLE}
          onChange={(e) => setStyle({ ...style, style: e.target.value })}
          rows={11}
          value={style.style}
        />
      </label>
      {style.colors ? (
        <div className="style-words__field">
          <span>Colors</span>
          <div className="style-words__colors">
            <Segmented
              label="Colors"
              onChange={(from) =>
                setStyle({ ...style, usesColors: from === "picture" })
              }
              options={[
                { label: "The brand's", value: "brand" },
                { label: "The picture's", value: "picture" },
              ]}
              value={style.usesColors ? "picture" : "brand"}
            />
            <Swatches colors={style.usesColors ? style.colors : brands} />
          </div>
        </div>
      ) : null}
      <p className="cover-refs__hint">
        Only what you name is drawn, in any style: no lab equipment, words or
        brackets.
      </p>
      <div className="cover-details__actions">
        <button
          className="studio__button studio__button--primary"
          disabled={empty || styles.saving}
          onClick={() => void styles.save(style)}
          type="button"
        >
          {styles.saving ? "Saving…" : "Save and use"}
        </button>
        <button
          className="studio__button"
          disabled={empty}
          onClick={() => {
            styles.use(style);
            styles.close();
          }}
          type="button"
        >
          Use without saving
        </button>
        <button className="studio__button" onClick={styles.pick} type="button">
          Another picture
        </button>
        {style.id ? (
          <button
            className="studio__button"
            onClick={() => void styles.remove(style)}
            type="button"
          >
            Delete it
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** The picture being read, and what to do when it couldn't be. */
function Reading({
  error,
  picture,
  styles,
}: {
  error: string | null;
  picture: string;
  styles: CoverStyles;
}) {
  if (!error) {
    return (
      <p aria-live="polite" className="style-words__side">
        {picture ? "Reading how it is drawn…" : "Uploading…"}
      </p>
    );
  }
  return (
    <div className="style-words__side">
      <p role="alert">{error}</p>
      <div className="cover-details__actions">
        <button
          className="studio__button"
          onClick={() => void styles.read(picture)}
          type="button"
        >
          Try again
        </button>
        <button className="studio__button" onClick={styles.pick} type="button">
          Another picture
        </button>
      </div>
    </div>
  );
}

export function StyleWindow({ studio }: { studio: CoverStudio }) {
  const styles = useStylesHere();
  const step = styles?.step ?? null;
  const readFile = styles?.readFile;
  const picking = step?.at === "pick";
  useEffect(() => {
    if (!(picking && readFile)) {
      return;
    }
    const paste = (e: ClipboardEvent) => {
      const file = pictureIn(e.clipboardData?.files);
      if (file) {
        e.preventDefault();
        void readFile(file);
      }
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [picking, readFile]);
  if (!(styles && step)) {
    return null;
  }
  const drop = (e: DragEvent) => {
    e.preventDefault();
    const file = pictureIn(e.dataTransfer.files);
    if (file) {
      void styles.readFile(file);
    }
  };
  const picture = step.at === "words" ? step.style.picture : "";
  const shown = step.at === "read" ? step.picture : picture;
  return (
    <CoverWindow
      onOpenChange={(open) => (open ? undefined : styles.close())}
      open
      title={
        step.at === "words" && step.style.id
          ? "Your style"
          : "Style from a picture"
      }
    >
      <section
        aria-label="Drop a picture"
        className="style-window"
        onDragOver={(e) => e.preventDefault()}
        onDrop={drop}
      >
        {step.at === "pick" ? (
          <PickPicture styles={styles} />
        ) : (
          <div className="style-words">
            <div className="style-words__picture">
              {shown ? (
                <img alt="The one the style is from" src={shown} />
              ) : null}
            </div>
            {step.at === "read" ? (
              <Reading
                error={step.error}
                picture={step.picture}
                styles={styles}
              />
            ) : (
              <Words
                setStyle={styles.change}
                studio={studio}
                style={step.style}
                styles={styles}
              />
            )}
          </div>
        )}
      </section>
    </CoverWindow>
  );
}
