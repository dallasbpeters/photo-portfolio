import { Check, ImageUp, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

/**
 * Pictures for a new cover to go by: from any library collection, the brand's
 * own, ones made here, or an upload. Each is either a way of drawing or
 * something to put in the picture.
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

/** The references picked, each with how it is used. */
function Picked({
  model,
  onChange,
  references,
}: {
  model: CoverModel;
  onChange: (references: CoverReference[]) => void;
  references: readonly CoverReference[];
}) {
  if (references.length === 0) {
    return null;
  }
  return (
    <ul className="cover-refs__picked">
      {references.map((reference) => (
        <li className="cover-refs__one" key={reference.url}>
          <img alt="" height={40} src={reference.url} width={64} />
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
            className="studio__icon cover-refs__off"
            onClick={() =>
              onChange(references.filter((r) => r.url !== reference.url))
            }
            title="Take it off"
            type="button"
          >
            <X size={14} />
          </button>
        </li>
      ))}
    </ul>
  );
}

const isHttps = (url: string): boolean => url.startsWith("https://");

export function CoverReferences({
  model,
  onChange,
  references,
}: {
  model: CoverModel;
  onChange: (references: CoverReference[]) => void;
  references: readonly CoverReference[];
}) {
  const { collections } = useCollections();
  const [picked, setPicked] = useState<string | null>(null);
  const [storing, setStoring] = useState(false);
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
    ...collections.map((c) => ({
      label: c.itemCount === undefined ? c.name : `${c.name} · ${c.itemCount}`,
      value: c.id,
    })),
    ...(kit.has ? [{ label: "The brand kit's pictures", value: BRAND }] : []),
    { label: "Made here", value: MADE },
  ];
  const full = references.length >= MAX_COVER_REFERENCES;

  const toggle = (url: string) => {
    if (references.some((r) => r.url === url)) {
      onChange(references.filter((r) => r.url !== url));
    } else if (!full) {
      onChange([...references, { url, use: "style" }]);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setStoring(true);
    try {
      toggle(await storePicture(file));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload it");
    } finally {
      setStoring(false);
    }
  };

  if (model.references === "none") {
    return (
      <p className="cover-maker__cost">
        {model.label} takes no references.
        {references.length > 0 ? " Yours are kept for another model." : ""}
      </p>
    );
  }
  return (
    <div className="cover-refs">
      <Picked model={model} onChange={onChange} references={references} />
      <div className="cover-refs__bar">
        <Select
          items={sources}
          onValueChange={(next) => {
            if (next !== null) {
              setPicked(next);
            }
          }}
          value={from}
        >
          <SelectTrigger aria-label="Pictures from" size="sm" tone="board">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sources.map((source) => (
              <SelectItem key={source.value} value={source.value}>
                {source.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="studio__button cover-refs__upload">
          <ImageUp aria-hidden size={14} />
          {storing ? "Uploading…" : "Upload"}
          <input
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="studio__file"
            disabled={storing || full}
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
            type="file"
          />
        </label>
      </div>
      {shown.length > 0 ? (
        <div className="cover-refs__grid">
          {shown.map((url) => {
            const on = references.some((r) => r.url === url);
            return (
              <button
                aria-label={on ? "Stop using this picture" : "Use this picture"}
                aria-pressed={on}
                className="cover-refs__tile"
                disabled={full && !on}
                key={url}
                onClick={() => toggle(url)}
                type="button"
              >
                <img alt="" height={72} loading="lazy" src={url} width={72} />
                {on ? <Check aria-hidden size={14} /> : null}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="cover-maker__cost">
          {isLoading ? "Loading…" : "No pictures here yet."}
        </p>
      )}
      <p className="cover-maker__cost">
        {full
          ? `That's the most one cover takes: ${MAX_COVER_REFERENCES}.`
          : `Pick up to ${MAX_COVER_REFERENCES}.`}
      </p>
    </div>
  );
}
