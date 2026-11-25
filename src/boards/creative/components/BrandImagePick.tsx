import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit";
import { useCollectionImages } from "../../../hooks/useCollectionImages";
import "./BrandImagePick.css";

/**
 * A component's Picture property: the picture it shows now, and every picture
 * the brand has to swap in for it. Logos (SVGs among them), the on-brand
 * images and the brand's library collection, in that order.
 */

interface Pick {
  label: string;
  url: string;
}

const SVG = /\.svg(\?|#|$)/i;

/** The brand's pictures, each once, logos first. */
const picturesOf = (
  doc: BrandKitDoc | null,
  library: { title?: string | null; url: string }[]
): { group: string; picks: Pick[] }[] => {
  const seen = new Set<string>();
  const fresh = (picks: Pick[]) =>
    picks.filter((p) => {
      if (!p.url || seen.has(p.url)) {
        return false;
      }
      seen.add(p.url);
      return true;
    });
  return [
    {
      group: "Logos",
      picks: fresh(
        (doc?.logos ?? []).map((l) => ({
          label: l.label || "Logo",
          url: l.url,
        }))
      ),
    },
    {
      group: "Images",
      picks: fresh((doc?.onBrand ?? []).map((url) => ({ label: "", url }))),
    },
    {
      group: "Library",
      picks: fresh(library.map((i) => ({ label: i.title ?? "", url: i.url }))),
    },
  ].filter((g) => g.picks.length > 0);
};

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
              This brand has no pictures yet. Add logos or images in Brand kits.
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
        </div>
      ) : null}
    </div>
  );
}
