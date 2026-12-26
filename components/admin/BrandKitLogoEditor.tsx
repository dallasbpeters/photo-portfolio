import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import { GripVertical } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import {
  type BrandKitDoc,
  type LogoEntry,
  MAX_LOGOS,
} from "../../config/brandKit";
import { toggleChosen } from "../../config/logoSet";
import { portfolioService } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  ChooseGround,
  ChosenLogos,
  LinkPlacedLogos,
} from "./BrandKitChosenLogo";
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
        <ul className="brand-kit__logos">
          {doc.logos.map((logo, index) => (
            // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a drop target; the handle inside it is the keyboard route
            <li
              className="brand-kit__logo"
              // biome-ignore lint/suspicious/noArrayIndexKey: a logo's identity here is its place in the list, and two uploads of the same file share a url
              key={`logo-${index}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                move(
                  Number(e.dataTransfer.getData("text/x-logo-index")),
                  index
                );
              }}
            >
              <button
                aria-label={`Move ${logo.label || "logo"}: drag, or use the arrow keys`}
                className="brand-kit__handle"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/x-logo-index", String(index));
                  e.dataTransfer.effectAllowed = "move";
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                    move(index, index + (e.key === "ArrowUp" ? -1 : 1));
                  }
                }}
                title="Drag to reorder"
                type="button"
              >
                <GripVertical aria-hidden size={14} />
              </button>
              <img
                alt={logo.label}
                className="brand-kit__logo-image"
                height={64}
                src={logo.url}
                width={96}
              />
              <Input
                aria-label="Logo label"
                onChange={(e) =>
                  onChange({
                    ...doc,
                    logos: doc.logos.map((l, i) =>
                      i === index ? { ...l, label: e.target.value } : l
                    ),
                  })
                }
                placeholder="Primary mark"
                value={logo.label}
              />
              {/* The two numbers the guide, the logo stamp and the brand
                  check measure the mark against. */}
              <div className="brand-kit__logo-sizes">
                <label htmlFor={`${idBase}-clear-${index}`}>
                  <span>Clear space (% of width)</span>
                  <Input
                    id={`${idBase}-clear-${index}`}
                    max={400}
                    min={0}
                    onChange={(e) =>
                      onChange({
                        ...doc,
                        logos: doc.logos.map((l, i) =>
                          i === index
                            ? {
                                ...l,
                                clearSpace:
                                  Math.max(0, Number(e.target.value) || 0) /
                                  100,
                              }
                            : l
                        ),
                      })
                    }
                    step={5}
                    type="number"
                    value={Math.round(logo.clearSpace * 100)}
                  />
                </label>
                <label htmlFor={`${idBase}-min-${index}`}>
                  <span>Min width (px)</span>
                  <Input
                    id={`${idBase}-min-${index}`}
                    min={0}
                    onChange={(e) =>
                      onChange({
                        ...doc,
                        logos: doc.logos.map((l, i) =>
                          i === index
                            ? {
                                ...l,
                                minWidth: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              }
                            : l
                        ),
                      })
                    }
                    type="number"
                    value={logo.minWidth}
                  />
                </label>
              </div>
              {/* Puts the mark through the sizes, grounds and surfaces it is
                  really met at, and marks where the minWidth typed two fields
                  away actually falls. Only once the kit exists: a sheet is
                  named after the version it was made against. */}
              <div className="brand-kit__logo-actions">
                <ChooseGround
                  logo={logo}
                  onToggle={(ground) =>
                    onChange({
                      ...doc,
                      logos: toggleChosen(doc.logos, index, ground),
                    })
                  }
                />
                {/* Opens the mark in the SVG editor; saving replaces this row's
                  file. Not for a logo drawn from a canvas component, which is
                  drawn again from the component whenever that is saved. */}
                {SVG_FILE.test(logo.url) && !logo.componentId ? (
                  <Button
                    aria-label={`Edit ${logo.label || "logo"}`}
                    onClick={() => setEditing(index)}
                    size="xs"
                    title="Edit this logo; every place that uses it changes"
                    type="button"
                    variant="ghost"
                  >
                    Edit
                  </Button>
                ) : null}
                {onProof ? (
                  <Button
                    aria-label={`Proof ${logo.label || "logo"}`}
                    onClick={() => onProof(logo)}
                    size="xs"
                    title="Draw a proof sheet on a new board"
                    type="button"
                    variant="ghost"
                  >
                    Proof
                  </Button>
                ) : null}
                <Button
                  aria-label={`Remove ${logo.label || "logo"}`}
                  onClick={() =>
                    onChange({
                      ...doc,
                      logos: doc.logos.filter((_, i) => i !== index),
                    })
                  }
                  size="icon"
                  tone="danger"
                  type="button"
                  variant="ghost"
                >
                  <HugeiconsIcon icon={Delete02Icon} size={14} />
                </Button>
              </div>
            </li>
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
