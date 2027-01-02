import { Search } from "lucide-react";
import { useState } from "react";
import { Segmented } from "../../../components/admin/Segmented";
import { COVER_SIZES, type CoverSize } from "../../../config/coverScene";
import {
  COVER_TEMPLATES,
  type TemplateKind,
} from "../../../config/coverTemplates";
import { type Choice, ChoiceList } from "./PromptPop";

/**
 * Every size there is to pick, by what it is for: a network, or a print
 * product. A search looks through all of them at once.
 */

type Shelf = TemplateKind | "cover";

const SHELVES: { label: string; value: Shelf }[] = [
  { label: "Covers", value: "cover" },
  { label: "Social", value: "social" },
  { label: "Print", value: "print" },
  { label: "Screen", value: "screen" },
];

const SPACE = /\s+/;
const TIMES = /(?<=\d)\s*[x×]\s*(?=\d)/g;
const MARKS = /[·,/]/g;

/** "3.5 × 2 in" and "3.5x2" find the same thing. */
const plain = (text: string): string =>
  text.toLowerCase().replace(TIMES, "x").replace(MARKS, " ");

interface Listed {
  /** What a search looks in. */
  find: string;
  shelf: Shelf;
  size: CoverSize;
  under: string;
}

const LISTED: readonly Listed[] = [
  ...COVER_SIZES.map((size) => ({
    find: `${size.label} cover ${size.w}x${size.h}`,
    shelf: "cover" as const,
    size,
    under: "Covers",
  })),
  ...COVER_TEMPLATES.map((size) => ({
    find: `${size.under} ${size.label} ${size.also} ${size.w}x${size.h}`,
    shelf: size.kind,
    size,
    under: size.under,
  })),
].map((one) => ({ ...one, find: plain(one.find) }));

const matching = (asked: string): readonly Listed[] => {
  const words = plain(asked).split(SPACE).filter(Boolean);
  return LISTED.filter(({ find }) =>
    words.every((word) => find.includes(word))
  );
};

/** In the order each network or product first comes. */
const grouped = (rows: readonly Listed[]): [string, Listed[]][] => {
  const groups = new Map<string, Listed[]>();
  for (const row of rows) {
    groups.set(row.under, [...(groups.get(row.under) ?? []), row]);
  }
  return [...groups];
};

/** A size as its shape, drawn small. */
export function Shape({ h, w }: { h: number; w: number }) {
  const most = Math.max(w, h);
  return (
    <span aria-hidden className="cover-shape">
      <span
        style={{
          height: `${Math.max(20, (h / most) * 100)}%`,
          width: `${Math.max(20, (w / most) * 100)}%`,
        }}
      />
    </span>
  );
}

const choiceOf = ({ size }: Listed): Choice<string> => ({
  // A print is known by its inches, which its name already says.
  aside: size.inches ? undefined : `${size.w}×${size.h}`,
  glyph: <Shape h={size.h} w={size.w} />,
  label: size.label,
  value: size.id,
});

/** "Instagram · Story / Reel": what a size is called away from its list. */
export const sizeName = (size: CoverSize): string => {
  const listed = LISTED.find((one) => one.size.id === size.id);
  return !listed || listed.shelf === "cover"
    ? size.label
    : `${listed.under} · ${size.label}`;
};

export function SizePicker({
  onPick,
  value,
}: {
  onPick: (id: string) => void;
  /** The one in use; empty for a size of its own. */
  value: string;
}) {
  const [asked, setAsked] = useState("");
  const [shelf, setShelf] = useState<Shelf>(
    () => LISTED.find(({ size }) => size.id === value)?.shelf ?? "cover"
  );
  const searching = asked.trim() !== "";
  const rows = searching
    ? matching(asked)
    : LISTED.filter((one) => one.shelf === shelf);
  const groups = grouped(rows);
  /** Its own shelf is the one that is open once the search is cleared. */
  const pick = (id: string) => {
    setShelf(LISTED.find(({ size }) => size.id === id)?.shelf ?? shelf);
    onPick(id);
  };
  return (
    <div className="size-picker">
      <label className="size-picker__search">
        <Search aria-hidden size={14} />
        <input
          aria-label="Find a size"
          className="studio__input"
          onChange={(e) => setAsked(e.target.value)}
          placeholder={`Search ${LISTED.length} sizes: Instagram, 24x36…`}
          type="search"
          value={asked}
        />
      </label>
      {searching ? null : (
        <Segmented
          label="Sizes for"
          onChange={(next) => setShelf(next as Shelf)}
          options={SHELVES}
          value={shelf}
        />
      )}
      <div className="size-picker__list" tabIndex={-1}>
        {groups.map(([under, sizes]) => (
          <section key={under}>
            {shelf === "cover" && !searching ? null : <h4>{under}</h4>}
            <ChoiceList
              choices={sizes.map(choiceOf)}
              label={under}
              onPick={pick}
              value={value}
            />
          </section>
        ))}
        {groups.length === 0 ? (
          <p role="status">
            No size like that. Try a network, a product or its measurements.
          </p>
        ) : null}
      </div>
    </div>
  );
}
