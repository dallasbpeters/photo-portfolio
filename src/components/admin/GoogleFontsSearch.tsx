import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import type { CatalogFont } from "../../../config/fontRef.js";
import { brandKitsApi } from "../../services/brandKitService";
import { loadFontPreview } from "../../theme/remoteFonts";
import { Input } from "../ui/input";

const CATEGORIES = [
  ["all", "All"],
  ["sans", "Sans"],
  ["serif", "Serif"],
  ["display", "Display"],
  ["handwriting", "Script"],
  ["mono", "Mono"],
] as const;
type Category = (typeof CATEGORIES)[number][0];
const CATEGORY_LABELS: Record<Category, string> = {
  all: "All",
  display: "Display",
  handwriting: "Script",
  mono: "Monospace",
  sans: "Sans serif",
  serif: "Serif",
};
const categoryLabel = (category: string): string =>
  CATEGORY_LABELS[category as Category] ?? category;
const FUN_SEARCH_TERMS = [
  "fun",
  "playful",
  "cute",
  "happy",
  "wacky",
  "childlike",
];
const SHOWN = 30;

export function GoogleFontsSearch({
  onAdd,
  taken,
}: {
  onAdd: (font: CatalogFont) => void;
  taken: Set<string>;
}) {
  const { data, error, isLoading } = useSWR(
    "google-fonts",
    brandKitsApi.googleFonts,
    { revalidateOnFocus: false }
  );
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const results = useRef<HTMLUListElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const searchTerms = q === "fun" ? FUN_SEARCH_TERMS : [q];
    return (data ?? [])
      .filter((font) => category === "all" || font.category === category)
      .filter(
        (font) =>
          !q ||
          [
            font.family,
            font.category,
            categoryLabel(font.category),
            ...(font.tags ?? []),
          ]
            .filter(Boolean)
            .some((term) =>
              searchTerms.some((searchTerm) =>
                term.toLowerCase().includes(searchTerm)
              )
            )
      )
      .slice(0, SHOWN);
  }, [category, data, query]);

  useEffect(() => {
    for (const font of matches) {
      loadFontPreview(font.family);
    }
  }, [matches]);

  return (
    <div className="brand-fonts__search stack stack--snug">
      <Input
        aria-label="Search Google Fonts"
        onChange={(event) => {
          setQuery(event.target.value);
          results.current?.scrollTo({ top: 0 });
        }}
        placeholder={
          data
            ? `Search ${data.length.toLocaleString()} fonts by name, style (Fun, Modern), or class…`
            : "Search Google Fonts by name, style, or class…"
        }
        value={query}
      />
      <div className="brand-fonts__chips">
        {CATEGORIES.map(([id, label]) => (
          <button
            aria-pressed={category === id}
            className="brand-fonts__chip"
            key={id}
            onClick={() => {
              setCategory(id);
              results.current?.scrollTo({ top: 0 });
            }}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {isLoading ? (
        <p className="brand-kit__hint">Loading Google Fonts…</p>
      ) : null}
      {error ? (
        <p className="brand-kit__hint">Couldn't load Google Fonts just now.</p>
      ) : null}
      <ul className="brand-fonts__results" ref={results}>
        {matches.map((font) => {
          const added = taken.has(`g:${font.family}`);
          return (
            <li key={font.family}>
              <button
                className="brand-fonts__result"
                disabled={added}
                onClick={() => onAdd(font)}
                type="button"
              >
                <span
                  className="brand-fonts__name"
                  style={{ fontFamily: `"${font.family}", var(--font-sans)` }}
                >
                  {font.family}
                </span>
                <span className="brand-fonts__meta">
                  {added
                    ? "Added"
                    : `+ Add · ${font.weights.length} weight${font.weights.length === 1 ? "" : "s"}${font.italic ? " · italic" : ""}`}
                </span>
                {font.category ? (
                  <span className="brand-fonts__meta">
                    {[categoryLabel(font.category), ...(font.tags ?? [])]
                      .slice(0, 3)
                      .join(" · ")}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
