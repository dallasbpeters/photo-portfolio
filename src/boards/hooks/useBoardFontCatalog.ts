import { useMemo } from "react";
import useSWR from "swr";
import type { BrandKitDoc } from "../../../config/brandKit";
import { fontRefId, parseFontRef } from "../../../config/fontRef";
import { FONT_CHOICES, findFont } from "../../../config/theme";
import { typefaceIds } from "../../../config/typefaceBinding";
import { useAdobeFonts } from "../../hooks/useAdobeFonts";
import { brandKitsApi } from "../../services/brandKitService";
import { useActiveBrand } from "../brand/ActiveBrand";

export interface BoardFontOption {
  /** Google's structural category and curated descriptive tags. */
  category?: string;
  label: string;
  source:
    | "Board"
    | "System"
    | "Brand"
    | "Installed"
    | "Adobe Fonts"
    | "Google Fonts"
    | "Fontshare";
  tags?: string[];
  /** A kit typeface's id: a pick ties the text to it (typefaceBinding.ts). */
  typefaceId?: string;
  value: string | null;
  weight?: number;
}

/** The plain faces every device has, for an element's typeface. */
export const SYSTEM_FACES = [
  { label: "Sans serif", value: "system:sans" },
  { label: "Serif", value: "system:serif" },
  { label: "Monospace", value: "system:mono" },
] as const;

export const boardFontLabel = (value: string | null): string =>
  parseFontRef(value)?.family ??
  findFont(value ?? "")?.label ??
  SYSTEM_FACES.find((f) => f.value === value)?.label ??
  "Board default";

/** Shared catalog metadata is fetched on opening, never per text item. */
export const useBoardFontCatalog = (
  open: boolean,
  /** The kit whose typefaces come first; the active brand's without one. */
  kit?: BrandKitDoc | null,
  /** An element's typeface: the plain System faces, and no board default. */
  system = false
) => {
  const brand = useActiveBrand();
  const google = useSWR(
    open ? "google-fonts" : null,
    brandKitsApi.googleFonts,
    {
      revalidateOnFocus: false,
    }
  );
  const fontshare = useSWR(
    open ? "fontshare-fonts" : null,
    brandKitsApi.fontshareFonts,
    {
      revalidateOnFocus: false,
    }
  );
  // A kit can arrive before its resolved doc does (the API sends null).
  const doc = kit ?? brand?.kit?.resolvedDoc;
  const faces = doc?.typefaces;
  // Every family in every Adobe Fonts project the kits connect, the active
  // brand's first among them (hooks/useAdobeFonts.ts).
  const adobe = useAdobeFonts(open, doc?.adobeKitId ?? null);
  const options = useMemo<BoardFontOption[]>(
    () => [
      ...(system
        ? SYSTEM_FACES.map((face) => ({ ...face, source: "System" as const }))
        : [{ label: "Board default", source: "Board" as const, value: null }]),
      ...(faces ?? []).flatMap((face, index) =>
        face.ref
          ? [
              {
                label: face.role ? `${face.name} · ${face.role}` : face.name,
                source: "Brand" as const,
                typefaceId: typefaceIds(faces ?? [])[index],
                value: face.ref,
              },
            ]
          : []
      ),
      ...(adobe.data ?? []).map((font) => ({
        label: font.label || font.family,
        source: "Adobe Fonts" as const,
        value: font.ref,
      })),
      ...FONT_CHOICES.map((font) => ({
        label: font.label,
        source: "Installed" as const,
        value: font.id,
      })),
      ...(google.data ?? []).map((font) => ({
        category: font.category,
        label: font.family,
        source: "Google Fonts" as const,
        tags: font.tags,
        value: `g:${font.family}`,
      })),
      ...(fontshare.data ?? []).map((font) => ({
        label: font.family,
        source: "Fontshare" as const,
        value: fontRefId({
          family: font.family,
          kitId: null,
          slug: font.slug,
          source: "fontshare",
        }),
        weight: font.weights.includes(400) ? 400 : font.weights[0],
      })),
    ],
    [adobe.data, faces, fontshare.data, google.data, system]
  );
  return { adobe, fontshare, google, options };
};
