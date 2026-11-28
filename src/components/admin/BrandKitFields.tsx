import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import PlusSignIcon from "@hugeicons-pro/core-stroke-standard/PlusSignIcon";
import { GripVertical } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  isHexColor,
  type LogoEntry,
  MAX_LOGOS,
  MAX_PALETTE,
} from "../../../config/brandKit.js";
import { paletteIds } from "../../../config/paletteBinding.js";
import { paletteFromCss } from "../../../config/paletteFromCss.js";
import { paletteSwatches } from "../../boards/brand/ActiveBrand";
import { ColorWell } from "../../boards/ColorWell";
import { LOOK_FAMILIES, LOOKS } from "../../editor/presets";
import {
  findLook,
  SAVED_FAMILY,
  SAVED_LOOK_FAMILY,
  savedToLook,
  useExtraLooks,
} from "../../editor/savedLooks";
import { portfolioService } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import "./BrandKitsPanel.css";

/**
 * The parts of a kit somebody types into: look, colors, logos, typefaces.
 *
 * Split out of BrandKitsPanel, which was over the 500-line ceiling and failing
 * CI. The seam is editing: everything here takes a document and a setter and
 * changes one part of it, and none of it knows about loading, saving, versions or
 * the library — which is what KitEditor and the panel are about.
 */

export function LookPicker({
  doc,
  onChange,
}: {
  doc: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
}) {
  // Saved looks (made in the photo editor) can be a brand's look too.
  const { saved } = useExtraLooks();
  const savedLooks = saved.map(savedToLook);
  const families = [
    ...(savedLooks.length > 0 ? [SAVED_LOOK_FAMILY] : []),
    ...LOOK_FAMILIES,
  ];
  const chosen = doc.look ? findLook(doc.look.id, saved) : null;
  const [family, setFamily] = useState(
    chosen?.family ?? LOOK_FAMILIES[0]?.id ?? "a"
  );
  const inFamily =
    family === SAVED_FAMILY
      ? savedLooks
      : LOOKS.filter((look) => look.family === family);

  return (
    <div className="stack stack--tight">
      <div className="brand-kit__families">
        {families.map((entry) => (
          <button
            aria-pressed={entry.id === family}
            className={`brand-kit__family ${
              entry.id === family ? "brand-kit__family--on" : ""
            }`}
            key={entry.id}
            onClick={() => setFamily(entry.id)}
            style={{ background: entry.color }}
            title={`${entry.name} — ${entry.description}`}
            type="button"
          >
            {entry.letter}
          </button>
        ))}
      </div>

      <div className="brand-kit__looks">
        <button
          className={`brand-kit__look ${doc.look ? "" : "brand-kit__look--on"}`}
          onClick={() => onChange({ ...doc, look: null })}
          type="button"
        >
          No look
        </button>
        {inFamily.map((look) => (
          <button
            className={`brand-kit__look ${
              doc.look?.id === look.id ? "brand-kit__look--on" : ""
            }`}
            key={look.id}
            onClick={() =>
              onChange({
                ...doc,
                look: { id: look.id, strength: doc.look?.strength ?? 1 },
              })
            }
            title={look.name}
            type="button"
          >
            {look.code}
          </button>
        ))}
      </div>

      {doc.look ? (
        <label className="brand-kit__strength">
          <span className="admin-note--quiet">
            {chosen ? chosen.name : "Unknown look"} ·{" "}
            {Math.round(doc.look.strength * 100)}%
          </span>
          <input
            aria-label="Look strength"
            max={1}
            min={0}
            onChange={(e) =>
              onChange({
                ...doc,
                look: {
                  id: doc.look?.id ?? "",
                  strength: Number(e.target.value),
                },
              })
            }
            step={0.05}
            type="range"
            value={doc.look.strength}
          />
        </label>
      ) : null}
    </div>
  );
}

/**
 * Colors out of a pasted stylesheet.
 *
 * A brand's colors almost always already exist as CSS — a tokens file, a theme
 * block — and retyping six hex codes into six fields is how one of them ends up
 * wrong. Custom property names come across as the color's name, because
 * `--brand-ink: #101a2b` already knows both halves of a palette entry.
 *
 * Added to the palette rather than replacing it, and deduplicated against what
 * is already there: pasting twice should not double the palette.
 */
export function CssImport({
  doc,
  onChange,
}: {
  doc: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
}) {
  const [css, setCss] = useState("");
  const found = paletteFromCss(css);
  const fresh = found.filter(
    (entry) => !doc.palette.some((existing) => existing.value === entry.value)
  );

  return (
    <div className="stack stack--snug">
      <textarea
        aria-label="CSS to read colors from"
        className="admin-control brand-kit__css"
        onChange={(e) => setCss(e.target.value)}
        placeholder={
          ":root {\n  --brand-ink: #101a2b;\n  --brand-signal: #4ade80;\n}"
        }
        value={css}
      />
      <div className="row row--between">
        <span className="admin-note--quiet">
          {css.trim() === ""
            ? "Paste a tokens file, a theme block, or any rule."
            : `${found.length} found · ${fresh.length} new`}
        </span>
        <Button
          disabled={fresh.length === 0}
          onClick={() => {
            onChange({
              ...doc,
              palette: [...doc.palette, ...fresh].slice(0, MAX_PALETTE),
            });
            setCss("");
          }}
          type="button"
          variant="outline"
        >
          Add {fresh.length || ""} color{fresh.length === 1 ? "" : "s"}
        </Button>
      </div>
    </div>
  );
}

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
  onChange,
  onProof,
}: {
  doc: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
  /** Draws a proof sheet for one mark. Absent on a kit with no version yet. */
  onProof?: (logo: LogoEntry) => void;
}) {
  const [isUploading, setIsUploading] = useState(false);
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

  return (
    <div className="stack stack--tight">
      {doc.logos.length > 0 ? (
        <ul className="brand-kit__logos">
          {doc.logos.map((logo, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a logo's identity here is its place in the list, and two uploads of the same file share a url
            <li className="brand-kit__logo" key={`logo-${index}`}>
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
            </li>
          ))}
        </ul>
      ) : (
        <p className="brand-kit__empty-note">No logo yet.</p>
      )}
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

const PALETTE_ROLES = [
  ["background", "Background"],
  ["ink", "Ink / text"],
  ["surface", "Surface"],
  ["accent", "Accent"],
  ["button", "Button"],
  ["button-text", "Button text"],
  ["muted-text", "Muted text"],
  ["border", "Border"],
  ["success", "Success"],
  ["warning", "Warning"],
  ["error", "Error"],
  ["danger", "Danger"],
  ["info", "Info"],
  ["decorative", "Decorative / other"],
] as const;

/** One color row: what it is, what it is for, and the color itself. */
export function PaletteEditor({
  doc,
  onChange,
}: {
  doc: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
}) {
  const paletteKeys = paletteIds(doc.palette);
  const identified = doc.palette.map((entry, i) => ({
    ...entry,
    id: paletteKeys[i],
  }));
  const set = (index: number, patch: Partial<BrandKitDoc["palette"][number]>) =>
    onChange({
      ...doc,
      palette: identified.map((entry, i) =>
        i === index ? { ...entry, ...patch } : entry
      ),
    });
  /* Order matters: the first brand color is the kit's accent everywhere it
     is used, and the guide shows colors in this order. Drag a row by its
     handle, or focus the handle and use the arrow keys. */
  const move = (from: number, to: number) => {
    if (to < 0 || to >= doc.palette.length || from === to) {
      return;
    }
    const palette = [...identified];
    const [entry] = palette.splice(from, 1);
    if (entry) {
      palette.splice(to, 0, entry);
      onChange({ ...doc, palette });
    }
  };
  return (
    <div className="stack stack--tight">
      {doc.palette.map((entry, index) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: the row is a drop target; the handle inside it is the keyboard route
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: same
        <div
          className="brand-kit__row brand-kit__row--sortable"
          // biome-ignore lint/suspicious/noArrayIndexKey: a palette entry has no identity but its position — two colors may share a value and a name, and keying on content collapsed two new entries into one
          key={`palette-${index}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            move(Number(e.dataTransfer.getData("text/x-palette-index")), index);
          }}
        >
          <button
            aria-label={`Move ${entry.name || entry.value}: drag, or use the arrow keys`}
            className="brand-kit__handle"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("text/x-palette-index", String(index));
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
          <ColorWell
            alpha={false}
            label="Color"
            onChange={(value) => set(index, { value })}
            swatches={paletteSwatches(doc.palette)}
            value={isHexColor(entry.value) ? entry.value : "#000000"}
          />
          <Input
            aria-label="Color name"
            onChange={(e) => set(index, { name: e.target.value })}
            placeholder="Ink"
            value={entry.name}
          />
          <Select
            onValueChange={(role) => {
              if (role !== null) {
                set(index, { role });
              }
            }}
            value={
              PALETTE_ROLES.some(([role]) => role === entry.role)
                ? entry.role
                : ""
            }
          >
            <SelectTrigger aria-label="Color role">
              <SelectValue placeholder="Choose role" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {PALETTE_ROLES.map(([role, label]) => (
                  <SelectItem key={role} value={role}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button
            aria-label={`Remove ${entry.name || entry.value}`}
            onClick={() =>
              onChange({
                ...doc,
                palette: identified.filter((_, i) => i !== index),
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
      ))}
      {doc.palette.length < MAX_PALETTE ? (
        <Button
          onClick={() =>
            onChange({
              ...doc,
              palette: [
                ...doc.palette,
                {
                  id: crypto.randomUUID(),
                  name: "",
                  role: "",
                  value: "#000000",
                },
              ],
            })
          }
          type="button"
          variant="outline"
        >
          <HugeiconsIcon icon={PlusSignIcon} size={14} />
          Add color
        </Button>
      ) : (
        <p className="brand-kit__empty-note">
          {MAX_PALETTE} colors is the most a kit can constrain anything with.
        </p>
      )}
    </div>
  );
}

/** The kit being edited, beside what it produces. */
