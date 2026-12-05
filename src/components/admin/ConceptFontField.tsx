import { createContext, useContext, useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import type { BrandKitDoc, TypefaceEntry } from "../../../config/brandKit.js";
import { fontRefId, parseFontRef } from "../../../config/fontRef.js";
import { FONT_CHOICES, type FontId } from "../../../config/theme.js";
import { typefaceIds } from "../../../config/typefaceBinding.js";
import { useAdobeFonts } from "../../hooks/useAdobeFonts";
import { brandKitsApi } from "../../services/brandKitService";
import { loadFont } from "../../theme/fonts";
import {
  loadFontPreview,
  loadFontRef,
  loadFontsharePreview,
} from "../../theme/remoteFonts";
import { Input } from "../ui/input";
import {
  type ConceptOptionGroup,
  ConceptSelect,
  optionsOf,
} from "./ConceptControls";
import { conceptFontPatch, conceptFontSelection } from "./ReviewConceptBrand";

const GOOGLE_RESULTS = 40;

/**
 * The kit an element's fields are edited against (ReviewConceptElementFields
 * provides it): a font picker given no kit of its own lists this one's
 * typefaces, so every picker in the panel offers the same brand fonts.
 */
export const ConceptBrandContext = createContext<BrandKitDoc | null>(null);

const catalogGroup = (
  label: string,
  fonts: { family: string; ref: string }[],
  isLoading: boolean,
  error: unknown
): ConceptOptionGroup => {
  let status: string | null = null;
  if (isLoading) {
    status = "Loading fonts…";
  } else if (error) {
    status = `${label} could not load`;
  } else if (fonts.length === 0) {
    status = "No matching fonts";
  }
  return {
    label,
    options: [
      ...(status
        ? [{ disabled: true, label: status, value: `status|${label}` }]
        : []),
      ...fonts.map((font) => ({
        label: font.family,
        value: `brand|${font.ref}`,
      })),
    ],
  };
};

export function ConceptFontField({
  brandDoc: ownDoc,
  family,
  fontId,
  fontRef,
  fontVar,
  label = "Typeface",
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  family: string;
  fontId?: string;
  fontRef?: string;
  /** The kit typeface it is tied to, when it is (typefaceBinding.ts). */
  fontVar?: string;
  label?: string;
  onChange: (patch: ReturnType<typeof conceptFontPatch>) => void;
}) {
  const panelDoc = useContext(ConceptBrandContext);
  const brandDoc = ownDoc ?? panelDoc;
  const [query, setQuery] = useState("");
  const searching = query.trim().length >= 2;
  const {
    data: googleFonts,
    error,
    isLoading,
  } = useSWR(searching ? "google-fonts" : null, brandKitsApi.googleFonts, {
    revalidateOnFocus: false,
  });
  const {
    data: fontshareFonts,
    error: fontshareError,
    isLoading: fontshareIsLoading,
  } = useSWR(
    searching ? "fontshare-fonts" : null,
    brandKitsApi.fontshareFonts,
    { revalidateOnFocus: false }
  );
  // Every Adobe Fonts project the kits connect, this brand's first
  // (hooks/useAdobeFonts.ts).
  const { data: adobeFonts } = useAdobeFonts(
    true,
    brandDoc?.adobeKitId ?? null
  );
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return [];
    }
    return (googleFonts ?? [])
      .filter((font) => font.family.toLowerCase().includes(needle))
      .slice(0, GOOGLE_RESULTS);
  }, [googleFonts, query]);
  const fontshareMatches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return [];
    }
    return (fontshareFonts ?? [])
      .filter((font) => font.family.toLowerCase().includes(needle))
      .slice(0, GOOGLE_RESULTS);
  }, [fontshareFonts, query]);
  const selection =
    family === "brand" && fontVar
      ? `kit|${fontVar}`
      : conceptFontSelection(family, fontRef, fontId);
  const currentRef = parseFontRef(fontRef);

  useEffect(() => {
    if (fontRef) {
      loadFontRef(fontRef);
    }
    if (fontId) {
      void loadFont(fontId as FontId);
    }
  }, [fontId, fontRef]);

  useEffect(() => {
    for (const font of matches) {
      loadFontPreview(font.family);
    }
  }, [matches]);

  useEffect(() => {
    for (const font of fontshareMatches) {
      loadFontsharePreview(font.slug, font.weights[0] ?? 400);
    }
  }, [fontshareMatches]);

  const choose = (value: string) => {
    // A kit typeface ties the face to it: changing that typeface in the kit
    // changes this too.
    const tied = value.startsWith("kit|")
      ? kitFaces.find((face) => face.id === value.slice("kit|".length))
      : undefined;
    const patch = tied?.ref
      ? {
          fontFamily: "brand" as const,
          fontId: undefined,
          fontRef: tied.ref,
          fontVar: tied.id,
        }
      : conceptFontPatch(value);
    if (patch.fontRef) {
      loadFontRef(patch.fontRef);
    }
    if (patch.fontId) {
      void loadFont(patch.fontId as FontId);
    }
    onChange(patch);
  };

  const appFonts = useMemo(
    () => [...FONT_CHOICES].sort((a, b) => a.label.localeCompare(b.label)),
    []
  );
  const typefaces = brandDoc?.typefaces;
  const kitFaces = useMemo(() => {
    // biome-ignore lint/suspicious/noUnnecessaryConditions: no kit, no typefaces
    const own = typefaces ?? [];
    const ids = typefaceIds(own);
    const faces: (TypefaceEntry & { id?: string })[] = own
      .map((face, i) => ({ ...face, id: ids[i] }))
      .filter((face) => face.ref);
    for (const font of adobeFonts ?? []) {
      const { ref } = font;
      if (!faces.some((face) => face.ref === ref)) {
        faces.push({
          name: font.label,
          ref,
          role: "Adobe Fonts",
          weights: font.weights,
        });
      }
    }
    return faces;
  }, [adobeFonts, typefaces]);
  let selectedIsListed = true;
  if (family === "brand") {
    selectedIsListed = kitFaces.some((face) =>
      fontVar ? face.id === fontVar : face.ref === fontRef
    );
  } else if (family === "app") {
    selectedIsListed = appFonts.some((font) => font.id === fontId);
  }

  const groups: ConceptOptionGroup[] = [
    ...(!selectedIsListed && currentRef
      ? [
          {
            options: [
              {
                label: `${currentRef.family} · saved selection`,
                value: `brand|${fontRef}`,
              },
            ],
          },
        ]
      : []),
    {
      label: "System",
      options: optionsOf([
        ["sans", "Sans serif"],
        ["serif", "Serif"],
        ["mono", "Monospace"],
      ]),
    },
    ...(kitFaces.length > 0
      ? [
          {
            label: "Brand kit",
            options: kitFaces.map((face) => ({
              label: face.role ? `${face.name} · ${face.role}` : face.name,
              value: face.id ? `kit|${face.id}` : `brand|${face.ref}`,
            })),
          },
        ]
      : []),
    {
      label: "Fonts in this app",
      options: appFonts.map((font) => ({
        label: font.label,
        value: `app|${font.id}`,
      })),
    },
    ...(searching
      ? [
          catalogGroup(
            "Google Fonts",
            matches.map((font) => ({
              family: font.family,
              ref: `g:${font.family}`,
            })),
            isLoading,
            error
          ),
          catalogGroup(
            "Fontshare",
            fontshareMatches.map((font) => ({
              family: font.family,
              ref: fontRefId({
                family: font.family,
                kitId: null,
                slug: font.slug,
                source: "fontshare",
              }),
            })),
            fontshareIsLoading,
            fontshareError
          ),
        ]
      : []),
  ];

  return (
    <div className="review-concepts__field">
      <span>{label}</span>
      <Input
        aria-label={`Search Google Fonts and Fontshare for ${label.toLowerCase()}`}
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search fonts…"
        size="sm"
        type="search"
        value={query}
      />
      <ConceptSelect
        groups={groups}
        label={label}
        onChange={choose}
        value={selection}
      />
    </div>
  );
}
