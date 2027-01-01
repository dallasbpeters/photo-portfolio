import { Check, ImageUp, X } from "lucide-react";
import { useContext, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Segmented } from "../../../components/admin/Segmented";
import {
  type CoverModel,
  type CoverReference,
  MAX_COVER_REFERENCES,
  type ReferenceUse,
} from "../../../config/coverModels";
import { useCollectionImages } from "../../../hooks/useCollectionImages";
import { useCollections } from "../../../hooks/useCollections";
import { portfolioService } from "../../../services/portfolioService";
import { useShelf } from "../imageShelf";
import { useKitShelf } from "../kitShelf";
import { CoverGround } from "./BarChip";

/**
 * Pictures for a new cover to go by, chosen in a window of their own: every
 * library collection down the side, its pictures large, and the ones picked
 * along the foot, each either a way of drawing or something to put in.
 */

const MADE = "made";
const BRAND = "brand";

const USES: { label: string; title: string; value: ReferenceUse }[] = [
  {
    label: "Draw like it",
    title: "Takes its shading, line and finish, not what it shows",
    value: "style",
  },
  {
    label: "Put it in",
    title: "What it shows goes in the picture, redrawn in the cover's style",
    value: "subject",
  },
];

/** A picture from this computer, stored so the model can be sent its address. */
const storePicture = async (file: File): Promise<string> => {
  const { url } = await portfolioService.uploadImageFile(
    file,
    undefined,
    "boards/uploads"
  );
  return url;
};

const isHttps = (url: string): boolean => url.startsWith("https://");

interface PickerProps {
  model: CoverModel;
  onChange: (references: CoverReference[]) => void;
  references: readonly CoverReference[];
}

/** The references picked, each with how it is used. */
function Picked({ model, onChange, references }: PickerProps) {
  if (references.length === 0) {
    return (
      <p className="cover-refs__hint">
        Pick up to {MAX_COVER_REFERENCES}. A cover can be drawn like a picture,
        or have what it shows put in.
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
              options={USES}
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

function UploadButton({
  disabled,
  onStored,
}: {
  disabled: boolean;
  onStored: (url: string) => void;
}) {
  const [storing, setStoring] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setStoring(true);
    try {
      onStored(await storePicture(file));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload it");
    } finally {
      setStoring(false);
    }
  };
  return (
    <label className="studio__button cover-refs__upload">
      <ImageUp aria-hidden size={14} />
      {storing ? "Uploading…" : "Upload one"}
      <input
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="studio__file"
        disabled={storing || disabled}
        onChange={(e) => {
          void upload(e.target.files?.[0]);
          e.target.value = "";
        }}
        type="file"
      />
    </label>
  );
}

/** The window's insides, loaded only once it opens. */
function Picker({
  model,
  onChange,
  onDone,
  references,
}: PickerProps & { onDone: () => void }) {
  const { collections } = useCollections();
  const [picked, setPicked] = useState<string | null>(null);
  const from = picked ?? collections[0]?.id ?? MADE;
  const kit = useKitShelf(from === BRAND);
  const made = useShelf().urls;
  const { images, isLoading } = useCollectionImages(
    from === MADE || from === BRAND ? null : from
  );
  const shelves: Record<string, string[]> = {
    [BRAND]: kit.urls,
    [MADE]: made,
  };
  // Only a picture with an address the model can fetch.
  const shown = (shelves[from] ?? images.map((item) => item.url)).filter(
    isHttps
  );
  const sources = [
    ...collections.map((c) => ({ count: c.itemCount, id: c.id, name: c.name })),
    ...(kit.has
      ? [{ count: undefined, id: BRAND, name: "The brand kit's pictures" }]
      : []),
    { count: undefined, id: MADE, name: "Made here" },
  ];
  const full = references.length >= MAX_COVER_REFERENCES;
  const toggle = (url: string) => {
    if (references.some((r) => r.url === url)) {
      onChange(references.filter((r) => r.url !== url));
    } else if (!full) {
      onChange([...references, { url, use: "style" }]);
    }
  };
  return (
    <div className="cover-refs">
      <nav aria-label="Pictures from" className="cover-refs__sources">
        {sources.map((source) => (
          <button
            aria-pressed={source.id === from}
            className="cover-refs__source"
            key={source.id}
            onClick={() => setPicked(source.id)}
            type="button"
          >
            <span>{source.name}</span>
            {source.count === undefined ? null : <span>{source.count}</span>}
          </button>
        ))}
      </nav>
      <div className="cover-refs__pictures">
        {shown.length > 0 ? (
          <div className="cover-refs__grid">
            {shown.map((url) => {
              const on = references.some((r) => r.url === url);
              return (
                <button
                  aria-label={
                    on ? "Stop using this picture" : "Use this picture"
                  }
                  aria-pressed={on}
                  className="cover-refs__tile"
                  disabled={full && !on}
                  key={url}
                  onClick={() => toggle(url)}
                  type="button"
                >
                  <img
                    alt=""
                    height={200}
                    loading="lazy"
                    src={url}
                    width={200}
                  />
                  {on ? <Check aria-hidden size={18} /> : null}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="cover-refs__hint">
            {isLoading ? "Loading…" : "No pictures here yet."}
          </p>
        )}
      </div>
      <div className="cover-refs__foot">
        <Picked model={model} onChange={onChange} references={references} />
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
  const ground = useContext(CoverGround);
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent size="full">
        <DialogTitle>References</DialogTitle>
        <div className={`cover-window ${ground}`}>
          <Picker {...picker} onDone={() => onOpenChange(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
