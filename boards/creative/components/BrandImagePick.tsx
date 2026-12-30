import { ChevronDown, Images } from "lucide-react";
import { useState } from "react";
import { ImagePickerDialog } from "../../../components/admin/ImagePickerDialog";
import type { BrandKitDoc } from "../../../config/brandKit";
import { useCollectionImages } from "../../../hooks/useCollectionImages";
import { picturesOf } from "../../brand/brandPictures";
import "./BrandImagePick.css";
import { CollectionPicks } from "./CollectionPicks";

/**
 * A component's Picture property: the picture it shows now, and every picture
 * the brand has to swap in for it. Logos (SVGs among them), the on-brand
 * images, the brand's library collection and the Library's other
 * collections, in that order; and More pictures for the full picker: this
 * board, the photos, Unsplash and an upload.
 */

const SVG = /\.svg(\?|#|$)/i;

export function BrandImagePick({
  doc,
  label,
  mixed = false,
  onChange,
  value,
}: {
  doc: BrandKitDoc | null;
  label: string;
  mixed?: boolean;
  onChange: (url: string) => void;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const { images } = useCollectionImages(
    open ? doc?.libraryCollectionId : null
  );
  const groups = open ? picturesOf(doc, images) : [];
  let kind = "Picture";
  if (mixed) {
    kind = "Mixed";
  } else if (SVG.test(value)) {
    kind = "SVG";
  }
  return (
    <div className="image-pick">
      <button
        aria-expanded={open}
        className="image-pick__current"
        onClick={() => setOpen((o) => !o)}
        title="Choose another of the brand's pictures"
        type="button"
      >
        <span className="image-pick__thumb">
          {value && !mixed ? (
            <img alt="" height={32} src={value} width={32} />
          ) : null}
        </span>
        <span className="image-pick__name">
          {label}
          <small>{kind}</small>
        </span>
        <ChevronDown className="image-pick__chevron" size={13} />
      </button>
      {open ? (
        <div className="image-pick__groups">
          {groups.length === 0 ? (
            <p className="creative__hint">
              This brand has no pictures of its own yet. Add logos or images in
              Brand kits.
            </p>
          ) : null}
          {groups.map((g) => (
            <section className="image-pick__group" key={g.group}>
              <p className="creative__label">{g.group}</p>
              <div className="image-pick__grid">
                {g.picks.map((p) => (
                  <button
                    aria-label={p.label || "Use this picture"}
                    aria-pressed={p.url === value}
                    className="image-pick__tile"
                    key={p.url}
                    onClick={() => onChange(p.url)}
                    title={p.label || undefined}
                    type="button"
                  >
                    <img
                      alt=""
                      height={64}
                      loading="lazy"
                      src={p.url}
                      width={64}
                    />
                  </button>
                ))}
              </div>
            </section>
          ))}
          <CollectionPicks
            libraryId={doc?.libraryCollectionId ?? null}
            onPick={onChange}
            value={value}
          />
          <button
            className="image-pick__more"
            onClick={() => setBrowsing(true)}
            type="button"
          >
            <Images aria-hidden size={13} />
            More pictures: this board, photos, upload…
          </button>
        </div>
      ) : null}
      <ImagePickerDialog
        brandDoc={doc}
        current={value || null}
        onClose={() => setBrowsing(false)}
        onPick={onChange}
        open={browsing}
        title={`Choose ${label}`}
      />
    </div>
  );
}
