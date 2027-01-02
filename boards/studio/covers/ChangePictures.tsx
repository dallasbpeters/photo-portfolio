import { ImagePlus, X } from "lucide-react";
import { MAX_COVER_REFERENCES } from "../../../config/coverModels";
import { shortModel } from "./promptCopy";
import { labelOfUse } from "./referenceUses";
import type { CoverStudio } from "./useCoverStudio";
import "./ChangePictures.css";

/**
 * Pictures for a change to go by, in the prompt while it changes a cover:
 * the ones picked, the way to add one, and what to do about a model that
 * can't be sent any.
 */

interface ChangeProps {
  onOpen: () => void;
  studio: CoverStudio;
}

/** The pictures picked, each with what is taken from it. */
export function ChangePictures({ onOpen, studio }: ChangeProps) {
  const { changing, model, references, setReferences } = studio;
  if (!changing || model.references === "none" || references.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Pictures to go by" className="change-refs">
      {references.map((reference) => (
        <li className="change-refs__one" key={reference.url}>
          <button
            className="change-refs__open"
            onClick={onOpen}
            title="Change how it is used"
            type="button"
          >
            <img alt="" height={40} src={reference.url} width={54} />
            <span>{labelOfUse(model, reference.use, true)}</span>
          </button>
          <button
            aria-label="Take this picture off"
            className="change-refs__off"
            onClick={() =>
              setReferences(references.filter((r) => r.url !== reference.url))
            }
            type="button"
          >
            <X aria-hidden size={14} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Opens the pictures, for a model that can be sent one. */
export function AddPicture({ onOpen, studio }: ChangeProps) {
  const { model, references } = studio;
  if (
    model.references === "none" ||
    references.length >= MAX_COVER_REFERENCES
  ) {
    return null;
  }
  return (
    <button className="prompt__start" onClick={onOpen} type="button">
      <ImagePlus aria-hidden size={16} />
      Add a picture
    </button>
  );
}

/** What the model that drew a cover can't do with a picture, and one that can. */
export function ChangeLimit({ studio }: Pick<ChangeProps, "studio">) {
  const { changeWith, model, switchModel } = studio;
  if (!changeWith) {
    return null;
  }
  return (
    <p className="change-limit">
      <span>
        {model.references === "none"
          ? `${shortModel(model.label)} can't go by a picture.`
          : `${shortModel(model.label)} can draw like a picture, but not put one in.`}
      </span>
      <button
        className="change-limit__switch"
        onClick={switchModel}
        type="button"
      >
        Change it with {shortModel(changeWith.label)}
      </button>
    </p>
  );
}
