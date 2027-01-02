import { X } from "lucide-react";
import { Segmented } from "../../../components/admin/Segmented";
import {
  type CoverModel,
  type CoverReference,
  MAX_COVER_REFERENCES,
} from "../../../config/coverModels";
import { CoverWindow } from "./CoverWindow";
import { PictureShelves, UploadButton } from "./PictureShelves";
import { usesFor } from "./referenceUses";

/**
 * Pictures for a cover or a change to go by, chosen in a window of their own: every
 * library collection down the side, its pictures large, and the ones picked
 * along the foot, each either a way of drawing or something to put in.
 */

interface PickerProps {
  /** For a change to a cover, and not a new one. */
  changing?: boolean;
  model: CoverModel;
  onChange: (references: CoverReference[]) => void;
  references: readonly CoverReference[];
}

/** The references picked, each with how it is used. */
function Picked({
  changing = false,
  model,
  onChange,
  references,
}: PickerProps) {
  if (references.length === 0) {
    return (
      <p className="cover-refs__hint">
        Pick up to {MAX_COVER_REFERENCES}.{" "}
        {changing
          ? "Then say what to take from them, or have the cover drawn like one."
          : "A cover can be drawn like a picture, or have what it shows put in."}
      </p>
    );
  }
  return (
    <ul className="cover-refs__picked">
      {references.map((reference) => (
        <li className="cover-refs__one" key={reference.url}>
          <img alt="" height={48} src={reference.url} width={72} />
          {model.references === "any" ? (
            <Segmented
              label="How to use it"
              onChange={(use) =>
                onChange(
                  references.map((r) =>
                    r.url === reference.url ? { ...r, use } : r
                  )
                )
              }
              options={usesFor(changing)}
              value={reference.use}
            />
          ) : (
            <span>Draw like it</span>
          )}
          <button
            aria-label="Take this reference off"
            className="studio__icon"
            onClick={() =>
              onChange(references.filter((r) => r.url !== reference.url))
            }
            title="Take it off"
            type="button"
          >
            <X aria-hidden size={14} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The window's insides, loaded only once it opens. */
function Picker({
  changing = false,
  model,
  onChange,
  onDone,
  references,
}: PickerProps & { onDone: () => void }) {
  const full = references.length >= MAX_COVER_REFERENCES;
  const toggle = (url: string) => {
    if (references.some((r) => r.url === url)) {
      onChange(references.filter((r) => r.url !== url));
    } else if (!full) {
      const use = changing && model.references === "any" ? "subject" : "style";
      onChange([...references, { url, use }]);
    }
  };
  return (
    <div className="cover-refs">
      <PictureShelves
        isFull={full}
        isOn={(url) => references.some((r) => r.url === url)}
        onPick={toggle}
      />
      <div className="cover-refs__foot">
        <Picked
          changing={changing}
          model={model}
          onChange={onChange}
          references={references}
        />
        <div className="cover-refs__done">
          <UploadButton disabled={full} onStored={toggle} />
          <button
            className="studio__button studio__button--primary"
            onClick={onDone}
            type="button"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReferencePicker({
  onOpenChange,
  open,
  ...picker
}: PickerProps & {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <CoverWindow
      onOpenChange={onOpenChange}
      open={open}
      title={picker.changing ? "Pictures for the change" : "References"}
    >
      <Picker {...picker} onDone={() => onOpenChange(false)} />
    </CoverWindow>
  );
}
