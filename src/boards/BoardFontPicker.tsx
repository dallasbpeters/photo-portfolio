import { Popover } from "@base-ui/react/popover";
import { ChevronDown } from "lucide-react";
import {
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { BrandKitDoc } from "../../config/brandKit";
import { fontRefStack, parseFontRef } from "../../config/fontRef";
import { type FontId, findFont } from "../../config/theme";
import { loadFontFace } from "../theme/fonts";
import {
  loadFontPreview,
  loadFontRef,
  loadFontsharePreview,
} from "../theme/remoteFonts";
import {
  type BoardFontOption,
  boardFontLabel,
  useBoardFontCatalog,
} from "./hooks/useBoardFontCatalog";
import "./BoardFontPicker.css";

const PAGE_SIZE = 80;
const CATEGORY_LABELS: Record<string, string> = {
  display: "Display",
  handwriting: "Handwriting",
  mono: "Monospace",
  sans: "Sans serif",
  serif: "Serif",
};
const STYLE_SEARCH_TERMS: Record<string, readonly string[]> = {
  fun: [
    "active",
    "artistic",
    "awkward",
    "childlike",
    "cute",
    "excited",
    "happy",
    "innovative",
    "loud",
    "playful",
    "wacky",
  ],
  modern: ["futuristic", "geometric", "neo grotesque", "techno"],
};
const SOURCES = [
  "All",
  "Brand",
  "Adobe Fonts",
  "Installed",
  "Google Fonts",
  "Fontshare",
] as const;
type Source = (typeof SOURCES)[number];

const SYSTEM_STACKS: Record<string, string> = {
  "system:mono": "ui-monospace, Menlo, monospace",
  "system:sans": "ui-sans-serif, system-ui, sans-serif",
  "system:serif": "ui-serif, Georgia, serif",
};

const stackOf = (value: string | null): string | undefined => {
  if (value && value in SYSTEM_STACKS) {
    return SYSTEM_STACKS[value];
  }
  const ref = parseFontRef(value);
  return ref ? fontRefStack(ref) : findFont(value ?? "")?.stack;
};

/** Only the visible remote font names need preview stylesheets. */
const preview = (option: BoardFontOption) => {
  const ref = parseFontRef(option.value);
  if (ref?.source === "google") {
    loadFontPreview(ref.family);
  } else if (ref?.source === "fontshare" && ref.slug) {
    loadFontsharePreview(ref.slug, option.weight);
  } else if (ref?.source === "app") {
    // One weight to draw the name: not every weight of the family.
    void loadFontFace(ref.fontId as FontId, option.weight);
  } else if (ref) {
    loadFontRef(option.value);
  }
};

interface Catalog {
  error: unknown;
  isLoading: boolean;
  mutate: () => Promise<unknown>;
}

/** Loading and failure for one catalog; both can be true while SWR retries. */
function CatalogStatus({ catalog, name }: { catalog: Catalog; name: string }) {
  return (
    <>
      {catalog.isLoading ? (
        <p className="board-font-picker__status">Loading {name}…</p>
      ) : null}
      {catalog.error ? (
        <p className="board-font-picker__status">
          Couldn't load {name}.{" "}
          <button
            onClick={() => {
              void catalog.mutate();
            }}
            type="button"
          >
            Retry {name}
          </button>
        </p>
      ) : null}
    </>
  );
}

/**
 * The one font picker: search, the kit's typefaces first (with their
 * roles), then Adobe Fonts, the app's own, Google Fonts and Fontshare, each
 * name drawn in its face. Board text, every element's typeface and word,
 * and the page's font settings all pick fonts here.
 */
export function BoardFontPicker({
  kit,
  label = "Font",
  onChange,
  onPick,
  system = false,
  typefaceId,
  value,
  wide = false,
}: {
  /** The kit whose typefaces come first; the active brand's without one. */
  kit?: BrandKitDoc | null;
  /** What the trigger is called (its accessible name). */
  label?: string;
  onChange?: (family: string | null) => void;
  /** The whole option picked: its kit typeface, when it is one. */
  onPick?: (option: BoardFontOption) => void;
  /** An element's typeface: the System faces, no board default. */
  system?: boolean;
  /** The kit typeface the current font is tied to, if any. */
  typefaceId?: string;
  value: string | null;
  /** The panel's full width, rather than the toolbar's. */
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<Source>("All");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const popup = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const scrollPosition = useRef(0);
  const { adobe, fontshare, google, options } = useBoardFontCatalog(
    open,
    kit,
    system
  );
  // A source is a filter only when it has fonts to show.
  const sources = SOURCES.filter(
    (name) =>
      name === "All" ||
      name === "Google Fonts" ||
      name === "Fontshare" ||
      options.some((option) => option.source === name)
  );
  const isCurrent = (option: BoardFontOption) =>
    typefaceId ? option.typefaceId === typefaceId : option.value === value;
  const currentLabel = options.find(isCurrent)?.label ?? boardFontLabel(value);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const searchTerms = [needle, ...(STYLE_SEARCH_TERMS[needle] ?? [])];
    return options.filter(
      (option) =>
        (source === "All" || source === option.source) &&
        [
          option.label,
          option.category,
          option.category ? CATEGORY_LABELS[option.category] : undefined,
          ...(option.tags ?? []),
        ]
          .filter(Boolean)
          .some((term) =>
            searchTerms.some((searchTerm) =>
              term?.toLowerCase().includes(searchTerm)
            )
          )
    );
  }, [options, query, source]);
  const shown = useMemo(() => matches.slice(0, limit), [limit, matches]);

  useEffect(() => {
    if (open) {
      for (const option of shown) {
        preview(option);
      }
    }
  }, [open, shown]);

  useLayoutEffect(() => {
    if (open && list.current) {
      list.current.scrollTop = scrollPosition.current;
    }
  }, [open]);

  const resetList = () => {
    setLimit(PAGE_SIZE);
    scrollPosition.current = 0;
    list.current?.scrollTo({ top: 0 });
  };
  const choose = (option: BoardFontOption) => {
    onChange?.(option.value);
    onPick?.(option);
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    const buttons = Array.from(
      popup.current?.querySelectorAll<HTMLButtonElement>(
        "[data-font-option]"
      ) ?? []
    );
    const current = buttons.indexOf(
      document.activeElement as HTMLButtonElement
    );
    if (event.key === "Enter" && event.target === search.current) {
      event.preventDefault();
      buttons[0]?.click();
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = event.key === "ArrowDown" ? current + 1 : current - 1;
      buttons[Math.max(0, Math.min(next, buttons.length - 1))]?.focus();
    }
  };

  return (
    <Popover.Root
      onOpenChange={(next) => {
        setOpen(next);
      }}
      open={open}
    >
      <Popover.Trigger
        aria-label={label}
        className="board-font-picker__trigger"
        data-wide={wide || undefined}
        title={currentLabel}
      >
        <span>{currentLabel}</span>
        <ChevronDown aria-hidden size={12} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align="start"
          className="board-font-picker__positioner"
          sideOffset={4}
        >
          <Popover.Popup
            aria-label="Choose font"
            className="board-font-picker"
            initialFocus={search}
            onKeyDown={keyDown}
            onPointerDown={(event) => event.stopPropagation()}
            ref={popup}
          >
            <input
              aria-label="Search fonts"
              autoComplete="off"
              className="board-font-picker__search"
              onChange={(event) => {
                setQuery(event.target.value);
                resetList();
              }}
              placeholder="Search fonts, styles like Fun or Modern, or Serif…"
              ref={search}
              type="search"
              value={query}
            />
            <fieldset
              aria-label="Font source"
              className="board-font-picker__sources"
            >
              {sources.map((name) => (
                <button
                  aria-pressed={source === name}
                  key={name}
                  onClick={() => {
                    setSource(name);
                    resetList();
                  }}
                  type="button"
                >
                  {name}
                </button>
              ))}
            </fieldset>
            <p aria-live="polite" className="board-font-picker__status">
              {matches.length.toLocaleString()} fonts
            </p>
            <CatalogStatus catalog={adobe} name="Adobe Fonts" />
            <CatalogStatus catalog={google} name="Google Fonts" />
            <CatalogStatus catalog={fontshare} name="Fontshare" />
            <ul
              aria-label="Fonts"
              className="board-font-picker__list"
              onScroll={(event) => {
                scrollPosition.current = event.currentTarget.scrollTop;
              }}
              ref={list}
            >
              {shown.map((option) => (
                <li key={`${option.source}:${option.value}`}>
                  <button
                    aria-pressed={isCurrent(option)}
                    className="board-font-picker__option"
                    data-font-option
                    onClick={() => choose(option)}
                    type="button"
                  >
                    <span
                      style={{
                        fontFamily: stackOf(option.value),
                        fontWeight: option.weight,
                      }}
                    >
                      {option.label}
                    </span>
                    <small>
                      {option.source === "Google Fonts" && option.category
                        ? (CATEGORY_LABELS[option.category] ?? option.category)
                        : option.source}
                      {option.tags?.length
                        ? ` · ${option.tags.slice(0, 2).join(" · ")}`
                        : null}
                    </small>
                  </button>
                </li>
              ))}
              {shown.length < matches.length ? (
                <li>
                  <button
                    className="board-font-picker__more"
                    onClick={() => setLimit(limit + PAGE_SIZE)}
                    type="button"
                  >
                    Show more fonts ({matches.length - shown.length})
                  </button>
                </li>
              ) : null}
              {matches.length === 0 ? (
                <li className="board-font-picker__status">
                  No matching fonts.
                </li>
              ) : null}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
