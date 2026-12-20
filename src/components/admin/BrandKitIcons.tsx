import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import { createElement, useId, useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  iconFromSvg,
  type SvgDrawing,
  withIcons,
} from "../../../config/kitIconImport.js";
import {
  cleanKitIcons,
  type KitIcon,
  type KitIconSet,
} from "../../../config/kitIcons.js";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import "./BrandKitIcons.css";

/**
 * The kit's icon set, edited in the kit: add SVG files (or paste one), load a
 * whole set from a .json file, set the drawing rules, and remove icons. Every
 * change goes through cleanKitIcons, the same sanitizer the site tool and the
 * public guide use, and saves with the rest of the kit.
 */

const EMPTY: KitIconSet = {
  cap: "round",
  grid: 24,
  icons: [],
  join: "round",
  label: "",
  rules: "",
  stroke: 1.5,
};
const DEFAULT_GROUP = "Icons";
const CAPS: Record<KitIconSet["cap"], string> = {
  butt: "Flat",
  round: "Round",
  square: "Square",
};
const JOINS: Record<KitIconSet["join"], string> = {
  bevel: "Bevelled",
  miter: "Sharp",
  round: "Round",
};

/** One of the set's drawing rules, picked from its few choices. */
function Choice<T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (next: T) => void;
  options: Record<T, string>;
  value: T;
}) {
  return (
    <div className="brand-kit-icons__field">
      <span className="admin-caps">{label}</span>
      <Select
        onValueChange={(next) => onChange(String(next) as T)}
        value={value}
      >
        <SelectTrigger aria-label={label} size="sm">
          <SelectValue>{options[value]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(options) as T[]).map((key) => (
            <SelectItem key={key} value={key}>
              {options[key]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function IconPreview({ icon, set }: { icon: KitIcon; set: KitIconSet }) {
  const accents = new Set(icon.accent);
  const accent = icon.color ?? "var(--brand-kit-icons-accent)";
  return (
    <svg
      aria-hidden="true"
      className="brand-kit-icons__svg"
      fill="none"
      strokeLinecap={set.cap}
      strokeLinejoin={set.join}
      strokeWidth={set.stroke}
      viewBox={`0 0 ${set.grid} ${set.grid}`}
    >
      {icon.parts.map((part, i) => {
        const color = accents.has(i) ? accent : "currentColor";
        return createElement(part.tag, {
          ...part.attrs,
          key: i,
          style: { fill: part.filled ? color : "none", stroke: color },
        });
      })}
    </svg>
  );
}

export function BrandKitIcons({
  doc,
  effective,
  onChange,
}: {
  doc: BrandKitDoc;
  /** The kit as it resolves, parent included: what a sub-brand inherits. */
  effective: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
}) {
  const shown = doc.icons ?? effective.icons ?? EMPTY;
  const inherited = !doc.icons && Boolean(effective.icons);
  const [group, setGroup] = useState(DEFAULT_GROUP);
  const [pasted, setPasted] = useState("");
  const [pastedName, setPastedName] = useState("");
  const svgInput = useRef<HTMLInputElement>(null);
  const setInput = useRef<HTMLInputElement>(null);
  const ids = {
    grid: useId(),
    group: useId(),
    label: useId(),
    rules: useId(),
    stroke: useId(),
  };

  // A set with no icons left is no set: the guide then shows no Icons section.
  const save = (next: KitIconSet) =>
    onChange({ ...doc, icons: cleanKitIcons(next) });

  const addIcons = (icons: KitIcon[], drawing: SvgDrawing) => {
    if (icons.length > 0) {
      save(withIcons(shown, icons, drawing));
    }
  };

  const addFiles = async (files: File[]) => {
    const icons: KitIcon[] = [];
    let drawing: SvgDrawing = {};
    const notes: string[] = [];
    const read = await Promise.all(
      files.map(async (file) => ({ file, source: await file.text() }))
    );
    for (const { file, source } of read) {
      const result = iconFromSvg(source, file.name, group);
      if (result.icon) {
        icons.push(result.icon);
        drawing = icons.length === 1 ? result.drawing : drawing;
      }
      if (result.skipped.length > 0) {
        notes.push(`${file.name}: left out ${result.skipped.join(", ")}`);
      }
    }
    addIcons(icons, drawing);
    if (icons.length > 0) {
      toast.success(
        `Added ${icons.length} icon${icons.length === 1 ? "" : "s"}`
      );
    }
    for (const note of notes) {
      toast.message(note);
    }
  };

  const addPasted = () => {
    const result = iconFromSvg(pasted, pastedName || "icon", group);
    if (!result.icon) {
      toast.error(`Could not add it: ${result.skipped.join(", ")}`);
      return;
    }
    addIcons([result.icon], result.drawing);
    setPasted("");
    setPastedName("");
  };

  const loadSet = async (file: File) => {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      // Reported below, with every other file that holds no icon set.
    }
    const set = cleanKitIcons(parsed);
    if (!set) {
      toast.error(`${file.name} holds no icon set`);
      return;
    }
    onChange({ ...doc, icons: set });
    toast.success(`Loaded ${set.icons.length} icons from ${file.name}`);
  };

  const remove = (name: string) =>
    save({ ...shown, icons: shown.icons.filter((icon) => icon.name !== name) });

  return (
    <div className="stack stack--snug">
      <p className="brand-kit__hint">
        Line icons on a square grid, shown on the brand guide with their rules.
        Add SVG files or paste one; a second stroke color becomes the icon's
        accent. A file with a name already here replaces that icon.
        {inherited
          ? " These come from the parent brand: edit to make them this brand's."
          : ""}
      </p>

      <div className="brand-kit-icons__actions">
        <label className="brand-kit-icons__field" htmlFor={ids.group}>
          <span className="admin-caps">Add to group</span>
          <Input
            id={ids.group}
            onChange={(e) => setGroup(e.target.value)}
            placeholder={DEFAULT_GROUP}
            value={group}
          />
        </label>
        <Button
          onClick={() => svgInput.current?.click()}
          size="sm"
          variant="outline"
        >
          Add SVG files
        </Button>
        <Button
          onClick={() => setInput.current?.click()}
          size="sm"
          variant="ghost"
        >
          Load a set file
        </Button>
      </div>

      <details className="brand-kit-icons__paste">
        <summary>Paste an SVG</summary>
        <div className="stack stack--snug">
          <Input
            aria-label="Icon name"
            onChange={(e) => setPastedName(e.target.value)}
            placeholder="arrow-right"
            value={pastedName}
          />
          <textarea
            aria-label="SVG markup"
            className="brand-kit-icons__code"
            onChange={(e) => setPasted(e.target.value)}
            placeholder="<svg viewBox=&quot;0 0 24 24&quot;>…</svg>"
            rows={5}
            value={pasted}
          />
          <div>
            <Button
              disabled={!pasted.trim()}
              onClick={addPasted}
              size="sm"
              variant="outline"
            >
              Add icon
            </Button>
          </div>
        </div>
      </details>

      {shown.icons.length > 0 ? (
        <>
          <div className="brand-kit-icons__spec">
            <label className="brand-kit-icons__field" htmlFor={ids.label}>
              <span className="admin-caps">Set name</span>
              <Input
                id={ids.label}
                onChange={(e) => save({ ...shown, label: e.target.value })}
                placeholder="Square-cut line"
                value={shown.label}
              />
            </label>
            <label className="brand-kit-icons__field" htmlFor={ids.grid}>
              <span className="admin-caps">Grid</span>
              <Input
                id={ids.grid}
                min={8}
                onChange={(e) =>
                  save({ ...shown, grid: Number(e.target.value) || 24 })
                }
                type="number"
                value={shown.grid}
              />
            </label>
            <label className="brand-kit-icons__field" htmlFor={ids.stroke}>
              <span className="admin-caps">Line</span>
              <Input
                id={ids.stroke}
                min={0.25}
                onChange={(e) =>
                  save({ ...shown, stroke: Number(e.target.value) || 1.5 })
                }
                step={0.25}
                type="number"
                value={shown.stroke}
              />
            </label>
            <Choice
              label="Ends"
              onChange={(cap) => save({ ...shown, cap })}
              options={CAPS}
              value={shown.cap}
            />
            <Choice
              label="Corners"
              onChange={(join) => save({ ...shown, join })}
              options={JOINS}
              value={shown.join}
            />
          </div>
          <label className="brand-kit-icons__field" htmlFor={ids.rules}>
            <span className="admin-caps">How to use them</span>
            <textarea
              className="brand-kit-icons__code"
              id={ids.rules}
              onChange={(e) => save({ ...shown, rules: e.target.value })}
              rows={4}
              value={shown.rules}
            />
          </label>
          <ul className="brand-kit-icons__grid">
            {shown.icons.map((icon) => (
              <li className="brand-kit-icons__tile" key={icon.name}>
                <IconPreview icon={icon} set={shown} />
                <span className="brand-kit-icons__name">{icon.name}</span>
                <span className="brand-kit-icons__group">{icon.group}</span>
                <Button
                  aria-label={`Remove ${icon.name}`}
                  onClick={() => remove(icon.name)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <HugeiconsIcon icon={Delete02Icon} />
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <input
        accept=".svg,image/svg+xml"
        hidden
        multiple
        onChange={(e) => {
          const { files } = e.target;
          const picked = files ? [...files] : [];
          e.target.value = "";
          if (picked.length > 0) {
            void addFiles(picked);
          }
        }}
        ref={svgInput}
        type="file"
      />
      <input
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) {
            void loadSet(file);
          }
        }}
        ref={setInput}
        type="file"
      />
    </div>
  );
}
