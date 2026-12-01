import { type RefObject, useEffect, useRef, useState } from "react";
import { Input } from "../kit/Input";
import { Text } from "../kit/Text";

const HIGHLIGHT = "article-search";
const CURRENT = "article-search-current";

/** Every place the query appears in the article's text, as ranges. */
function findRanges(root: HTMLElement, query: string): Range[] {
  const needle = query.toLowerCase();
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.toLowerCase() ?? "";
    let at = text.indexOf(needle);
    while (at >= 0) {
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + needle.length);
      ranges.push(range);
      at = text.indexOf(needle, at + needle.length);
    }
  }
  return ranges;
}

function clearHighlights() {
  CSS.highlights?.delete(HIGHLIGHT);
  CSS.highlights?.delete(CURRENT);
}

/**
 * Search this article: matches are highlighted in the text without
 * changing it, Enter moves to the next one. The count shows only once
 * something is typed, so an empty field never reads as a failed search.
 */
export function ArticleSearch({
  body,
}: {
  body: RefObject<HTMLElement | null>;
}) {
  const [query, setQuery] = useState("");
  const [ranges, setRanges] = useState<Range[]>([]);
  const [current, setCurrent] = useState(0);
  const typed = query.trim().length > 1;
  const latest = useRef(ranges);
  latest.current = ranges;

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-find on each new query
  useEffect(() => {
    const root = body.current;
    const found = root && typed ? findRanges(root, query.trim()) : [];
    setRanges(found);
    setCurrent(0);
    clearHighlights();
    if (found.length && typeof Highlight !== "undefined") {
      CSS.highlights.set(HIGHLIGHT, new Highlight(...found));
    }
    return clearHighlights;
  }, [query]);

  useEffect(() => {
    const range = ranges[current];
    if (!range || typeof Highlight === "undefined") {
      return;
    }
    CSS.highlights.set(CURRENT, new Highlight(range));
    range.startContainer.parentElement?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [current, ranges]);

  const count = ranges.length;
  return (
    <div className="article-search">
      <Input
        label="Search this article"
        onKeyDown={(event) => {
          if (event.key === "Enter" && count) {
            event.preventDefault();
            setCurrent((c) => (c + (event.shiftKey ? count - 1 : 1)) % count);
          }
          if (event.key === "Escape") {
            setQuery("");
          }
        }}
        onValueChange={setQuery}
        placeholder="Search this article"
        value={query}
        variant="search"
      />
      {typed ? (
        <Text
          aria-live="polite"
          className="article-search__count"
          variant="small"
        >
          {count
            ? `${current + 1} of ${count} ${count === 1 ? "match" : "matches"} · Enter for next`
            : "No matches"}
        </Text>
      ) : null}
    </div>
  );
}
