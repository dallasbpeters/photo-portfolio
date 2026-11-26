import { X } from "lucide-react";
import { toast } from "sonner";
import { ImagePick } from "./ImagePick";

/**
 * More pictures for a layout, beside its main one: the ones chosen, in
 * order, each with a way to take it out; then the usual picker to add
 * another. Only pictures with an address that lasts can be kept (one on the
 * board or in a collection), so a frame made later can still find them.
 */
export function PhotosField({
  label,
  max,
  onChange,
  value,
}: {
  label: string;
  max: number;
  /** The addresses, comma-joined. */
  onChange: (next: string) => void;
  value: string[];
}) {
  const save = (next: string[]) => onChange(next.join(","));
  return (
    <>
      <div className="studio__field studio-photos">
        <span>{label}</span>
        <div className="studio-photos__row">
          {value.length === 0 ? (
            <small className="studio-photos__none">
              None yet. Pick from the row below.
            </small>
          ) : null}
          {value.map((url, i) => (
            <span className="studio-photos__item" key={url}>
              <img alt="" height={48} loading="lazy" src={url} width={48} />
              <button
                aria-label={`Take out photo ${i + 2}`}
                className="studio-photos__remove"
                onClick={() => save(value.filter((u) => u !== url))}
                type="button"
              >
                <X aria-hidden size={10} />
              </button>
            </span>
          ))}
        </div>
      </div>
      {value.length < max ? (
        <ImagePick
          label="Add a photo"
          onPick={(_local, source) => {
            if (!source) {
              toast.error(
                "Put that picture on the board first, then pick it here."
              );
              return;
            }
            if (!value.includes(source)) {
              save([...value, source]);
            }
          }}
        />
      ) : null}
    </>
  );
}
