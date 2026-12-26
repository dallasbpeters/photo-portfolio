import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import {
  type BrandKitDoc,
  type LogoEntry,
  MAX_LOGOS,
} from "../../config/brandKit";
import { toggleChosen } from "../../config/logoSet";
import { portfolioService } from "../../services/portfolioService";
import { ChosenLogos, LinkPlacedLogos } from "./BrandKitChosenLogo";
import { LogoCard } from "./BrandKitLogoCard";
import { LogoSvgEdit } from "./BrandKitLogoSvgEdit";
import "./BrandKitsPanel.css";

const SVG_FILE = /\.svg(?:$|\?)/i;

/** The list with one entry moved, or null when the move goes nowhere. */
export const moved = <T,>(list: readonly T[], from: number, to: number) => {
  if (to < 0 || to >= list.length || from === to) {
    return null;
  }
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/**
 * The logos, uploaded and shown.
 *
 * Uploaded into our own blob storage before the version is written, which patch
 * 031 requires and states the reason for: a logo referenced from someone else's
 * CDN is a logo that 404s on a handoff page months later.
 *
 * Shown on a chequerboard, because a mark is usually transparent and a
 * transparent logo on a flat panel is indistinguishable from a white one.
 */
export function LogoEditor({
  doc,
  kitId,
  onChange,
  onProof,
}: {
  doc: BrandKitDoc;
  /** The saved kit, for linking placed logos. Absent before the first save. */
  kitId?: string;
  onChange: (next: BrandKitDoc) => void;
  /** Draws a proof sheet for one mark. Absent on a kit with no version yet. */
  onProof?: (logo: LogoEntry) => void;
}) {
  const [isUploading, setIsUploading] = useState(false);
  /** The row open in the SVG editor. */
  const [editing, setEditing] = useState<number | null>(null);
  // The save lands after the editor has been open a while: read the kit then.
  const latest = useRef(doc);
  latest.current = doc;
  const idBase = useId();

  const upload = async (file: File) => {
    setIsUploading(true);
    try {
      const { url } = await portfolioService.uploadImageFile(
        file,
        undefined,
        "brand-kits/logos"
      );
      onChange({
        ...doc,
        logos: [
          ...doc.logos,
          { clearSpace: 0.5, label: file.name, minWidth: 96, rules: "", url },
        ].slice(0, MAX_LOGOS),
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload the logo");
    } finally {
      setIsUploading(false);
    }
  };

  /* Order matters: the first logo is the kit's main mark, the one the guide,
     the docs and the animated logo are made from. Drag a row by its handle,
     or focus the handle and use the arrow keys. */
  const move = (from: number, to: number) => {
    const logos = moved(doc.logos, from, to);
    if (logos) {
      onChange({ ...doc, logos });
    }
  };

  return (
    <div className="stack stack--tight">
      {doc.logos.length > 0 ? <ChosenLogos logos={doc.logos} /> : null}
      {kitId && doc.logos.some((logo) => logo.chosenFor) ? (
        <LinkPlacedLogos kitId={kitId} />
      ) : null}
      {doc.logos.length > 0 ? (
        <ul className="logo-cards">
          {doc.logos.map((logo, index) => (
            <LogoCard
              idBase={idBase}
              index={index}
              // biome-ignore lint/suspicious/noArrayIndexKey: a logo's identity here is its place in the list, and two uploads of the same file share a url
              key={`logo-${index}`}
              logo={logo}
              onEdit={
                SVG_FILE.test(logo.url) && !logo.componentId
                  ? () => setEditing(index)
                  : undefined
              }
              onMove={move}
              onProof={onProof ? () => onProof(logo) : undefined}
              onRemove={() =>
                onChange({
                  ...doc,
                  logos: doc.logos.filter((_, i) => i !== index),
                })
              }
              onToggle={(ground) =>
                onChange({
                  ...doc,
                  logos: toggleChosen(doc.logos, index, ground),
                })
              }
              onUpdate={(patch) =>
                onChange({
                  ...doc,
                  logos: doc.logos.map((l, i) =>
                    i === index ? { ...l, ...patch } : l
                  ),
                })
              }
            />
          ))}
        </ul>
      ) : (
        <p className="brand-kit__empty-note">No logo yet.</p>
      )}
      {editing !== null && doc.logos[editing] ? (
        <LogoSvgEdit
          logo={doc.logos[editing]}
          onClose={() => setEditing(null)}
          onSaved={(url) => {
            const at = editing;
            onChange({
              ...latest.current,
              logos: latest.current.logos.map((l, i) =>
                i === at ? { ...l, url } : l
              ),
            });
          }}
        />
      ) : null}
      {doc.logos.length < MAX_LOGOS ? (
        <input
          accept="image/png,image/svg+xml,image/webp,image/jpeg"
          aria-label="Upload a logo"
          className="admin-file"
          disabled={isUploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void upload(file);
            }
            e.target.value = "";
          }}
          type="file"
        />
      ) : null}
    </div>
  );
}
