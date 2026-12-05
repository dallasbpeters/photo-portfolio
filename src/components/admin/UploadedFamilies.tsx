import { useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc, TypefaceEntry } from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import {
  retargetTypeface,
  typefaceIds,
} from "../../../config/typefaceBinding.js";
import { mergeUploadedFamily } from "../../services/uploadFontFamily";
import { Button } from "../ui/button";

const isUpload = (entry: TypefaceEntry) =>
  parseFontRef(entry.ref)?.source === "upload";

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** The uploaded families the kit holds more than once, by name. */
export const repeatedUploads = (doc: BrandKitDoc): string[] => {
  const names = doc.typefaces.filter(isUpload).map((f) => f.name.trim());
  return [
    ...new Set(
      names.filter((n, i) => names.findIndex((m) => sameName(m, n)) !== i)
    ),
  ];
};

/**
 * The kit with every upload of one family joined into its first: one
 * stylesheet with all their weights, so text set in it takes the weight it
 * asks for. The first keeps its id and role, and components tied to any of
 * them, or set in their fonts, follow it.
 */
export const combineUploads = async (
  doc: BrandKitDoc,
  name: string
): Promise<BrandKitDoc> => {
  const ids = typefaceIds(doc.typefaces);
  const at = doc.typefaces.flatMap((f, i) =>
    isUpload(f) && sameName(f.name, name) ? [i] : []
  );
  const [first] = at;
  const keep = first === undefined ? undefined : doc.typefaces[first];
  if (first === undefined || !keep || at.length < 2) {
    return doc;
  }
  const refs = at.flatMap((i) => doc.typefaces[i]?.ref ?? []);
  const merged = await mergeUploadedFamily(
    parseFontRef(keep.ref)?.family ?? keep.name,
    refs
  );
  let { componentStyles } = doc;
  for (const i of at) {
    componentStyles = retargetTypeface(
      componentStyles,
      ids[first] ?? "",
      doc.typefaces[i]?.ref ?? null,
      merged.ref
    );
  }
  return {
    ...doc,
    componentStyles,
    typefaces: doc.typefaces.flatMap((face, i) => {
      if (i === first) {
        return [
          { ...face, id: ids[first], ref: merged.ref, weights: merged.weights },
        ];
      }
      return at.includes(i) ? [] : [face];
    }),
  };
};

/**
 * A note for each family uploaded a weight at a time, with a button that
 * joins its uploads into one family.
 */
export function RepeatedUploads({
  doc,
  onChange,
}: {
  doc: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  return repeatedUploads(doc).map((name) => (
    <div className="row row--snug" key={name}>
      <p className="brand-kit__hint">
        {name} was uploaded a weight at a time, so each weight is its own
        typeface and text can't move between them. Join them into one family
        with every weight.
      </p>
      <Button
        disabled={busy !== null}
        onClick={async () => {
          setBusy(name);
          try {
            onChange(await combineUploads(doc, name));
            toast.success(`${name} is one family now, with every weight`);
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : "Couldn't join them"
            );
          } finally {
            setBusy(null);
          }
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        {busy === name ? "Joining…" : `Join ${name}'s weights`}
      </Button>
    </div>
  ));
}
