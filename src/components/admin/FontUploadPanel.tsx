import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { TypefaceEntry } from "../../../config/brandKit.js";
import { isFontFamilyName } from "../../../config/fontRef.js";
import {
  FONT_ACCEPT,
  FONT_REFUSAL,
  fontExtension,
  guessCut,
  guessFamily,
  MAX_FONT_BYTES,
  MAX_FONT_FILES,
} from "../../../config/fontUpload.js";
import {
  type FontFileDraft,
  uploadFontFamily,
} from "../../services/uploadFontFamily";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

/**
 * A brand's own font files: pick every cut of one family, check the weight
 * and style read from each file name, name the family, and upload. The kit
 * gets a typeface like any other, loadable on guides, boards and pages.
 */

const WEIGHT_NAMES: Record<number, string> = {
  100: "Thin",
  200: "Extra light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extra bold",
  900: "Black",
};

const WEIGHTS = Object.keys(WEIGHT_NAMES).map(Number);

interface Row extends FontFileDraft {
  /** A local face to draw the row's sample in before anything uploads. */
  preview: string;
}

let previewCount = 0;

/** Registers a picked file as a face under a throwaway name, for its sample. */
const previewFace = (file: File): string => {
  previewCount += 1;
  const name = `font-upload-preview-${previewCount}`;
  file
    .arrayBuffer()
    .then((data) => new FontFace(name, data).load())
    .then((face) => document.fonts.add(face))
    .catch(() => undefined);
  return name;
};

const sizeLabel = (bytes: number) => `${Math.round(bytes / 1024)} KB`;

export function FontUploadPanel({
  onAdd,
}: {
  onAdd: (entry: TypefaceEntry) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [family, setFamily] = useState("");
  const [progress, setProgress] = useState<string | null>(null);

  // Closing the panel drops the preview faces it registered.
  useEffect(
    () => () => {
      for (const face of document.fonts) {
        if (face.family.startsWith("font-upload-preview-")) {
          document.fonts.delete(face);
        }
      }
    },
    []
  );

  const pick = (files: FileList | null) => {
    const all = [...(files ?? [])];
    const fonts = all.filter((f) => fontExtension(f.name));
    if (fonts.length < all.length) {
      toast.error(FONT_REFUSAL);
    }
    const big = fonts.find((f) => f.size > MAX_FONT_BYTES);
    if (big) {
      toast.error(`${big.name} is over 10 MB`);
      return;
    }
    const next = fonts.slice(0, MAX_FONT_FILES).map((file) => ({
      file,
      preview: previewFace(file),
      ...guessCut(file.name),
    }));
    setRows(next);
    if (next[0]) {
      setFamily(guessFamily(next[0].file.name));
    }
  };

  const update = (index: number, patch: Partial<Row>) =>
    setRows((all) => all.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const name = family.trim();
  const valid = isFontFamilyName(name);

  const upload = async () => {
    if (!(valid && rows.length)) {
      return;
    }
    setProgress("Uploading…");
    try {
      const ref = await uploadFontFamily(name, rows, (done, total) =>
        setProgress(`Uploading ${done} of ${total}…`)
      );
      onAdd({
        name,
        ref,
        role: "",
        weights: [...new Set(rows.map((r) => r.weight))].sort((a, b) => a - b),
      });
      setRows([]);
      setFamily("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="brand-fonts__upload stack stack--snug">
      <input
        accept={FONT_ACCEPT}
        className="sr-only"
        multiple
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
        ref={input}
        type="file"
      />
      <div className="row row--snug">
        <Button
          disabled={Boolean(progress)}
          onClick={() => input.current?.click()}
          type="button"
          variant="outline"
        >
          {rows.length ? "Choose other files" : "Choose font files"}
        </Button>
        <span className="brand-fonts__meta">
          WOFF2, WOFF, TTF or OTF. Pick every weight of one family together.
        </span>
      </div>
      {rows.length ? (
        <>
          <Input
            aria-label="Family name"
            onChange={(e) => setFamily(e.target.value)}
            placeholder="Family name, e.g. Acme Sans"
            value={family}
          />
          {name && !valid ? (
            <p className="brand-kit__hint">
              Use letters, numbers, spaces and hyphens only.
            </p>
          ) : null}
          <ul className="brand-fonts__files">
            {rows.map((row, index) => (
              <li className="brand-fonts__file" key={row.preview}>
                <span
                  className="brand-fonts__file-sample"
                  style={{
                    fontFamily: `"${row.preview}", var(--font-sans)`,
                  }}
                >
                  Aa
                </span>
                <span className="brand-fonts__file-name">
                  {row.file.name}
                  <small>{sizeLabel(row.file.size)}</small>
                </span>
                <span className="brand-fonts__weight">
                  <Select
                    items={WEIGHTS.map((w) => ({
                      label: `${w} ${WEIGHT_NAMES[w]}`,
                      value: w,
                    }))}
                    onValueChange={(next) => {
                      if (typeof next === "number") {
                        update(index, { weight: next });
                      }
                    }}
                    value={row.weight}
                  >
                    <SelectTrigger
                      aria-label={`Weight of ${row.file.name}`}
                      size="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent fit="content">
                      {WEIGHTS.map((w) => (
                        <SelectItem key={w} value={w}>
                          {w} {WEIGHT_NAMES[w]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </span>
                <span className="brand-fonts__italic">
                  <Checkbox
                    checked={row.style === "italic"}
                    id={`${row.preview}-italic`}
                    onChange={() =>
                      update(index, {
                        style: row.style === "italic" ? "normal" : "italic",
                      })
                    }
                  />
                  <label htmlFor={`${row.preview}-italic`}>Italic</label>
                </span>
              </li>
            ))}
          </ul>
          <div className="row row--snug">
            <Button
              disabled={!valid || Boolean(progress)}
              onClick={upload}
              type="button"
            >
              {progress ?? `Upload and add ${name || "family"}`}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
