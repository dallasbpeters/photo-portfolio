import {
  Cloud,
  type LucideIcon,
  PanelBottom,
  PanelTop,
  Sparkles,
  Star,
} from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { conceptFontStack } from "../../../config/conceptFont.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../../config/sectionDesigns.js";
import { PageSectionsView } from "./PageSectionsView";
import { libraryDrag } from "./pageLibraryDrag";
import { newSection, SECTION_INSERT, sectionTiles } from "./sectionInsert";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/**
 * The width a preview is drawn at, before it is shrunk to its tile: the
 * page's own (its type is sized for it), kept between a laptop's and 1440.
 */
const drawnWidth = (pageWidth: number) =>
  Math.min(1440, Math.max(1000, pageWidth));

/** The section types drawn as an icon: each is a page-wide effect, not a layout. */
const TYPE_ICON: Record<string, LucideIcon> = {
  footer: PanelBottom,
  hero: Star,
  sky: Cloud,
  stage: PanelTop,
  story: Sparkles,
};

/** How far a tile shrinks its preview: the tiles' width over the drawn one. */
const useTileScale = (width: number) => {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.2);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const measure = () => {
      const tile = el.querySelector<HTMLElement>(".section-tile__frame");
      if (tile?.clientWidth) {
        setScale(tile.clientWidth / width);
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [width]);
  return { ref, scale };
};

/**
 * One section design drawn as it would land on this page: the page's colors,
 * face and section style, the brand kit's components, at full width and
 * shrunk to the tile, as Framer's insert menu shows each section.
 */
const SectionPreview = memo(
  ({
    section,
    scale,
    style,
    width,
  }: {
    section: PageContentSection;
    scale: number;
    style: React.CSSProperties;
    width: number;
  }) => (
    <div
      aria-hidden
      className="section-tile__frame"
      inert
      style={{ background: style.background }}
    >
      <div
        className="section-tile__page"
        style={{ ...style, transform: `scale(${scale})`, width }}
      >
        <PageSectionsView sections={[section]} width={width} />
      </div>
    </div>
  )
);

/**
 * The Insert tab's Sections: each design as a picture of itself, and the
 * section types (hero, footer, Stage header, Story, Sky) by their icons.
 * Click one to add it at the end of the page, or drag it onto the page.
 */
export function PageSectionTiles({
  disabled,
  editor,
  onInsert,
  query,
}: {
  disabled: boolean;
  editor: Editor;
  onInsert: (value: string) => void;
  query: string;
}) {
  const width = drawnWidth(editor.page.width);
  const { ref, scale } = useTileScale(width);
  const { concept, sections } = editor.page;
  const { doc } = editor;
  // Made once per page style and kit, not on every draw: each has new ids.
  const samples = useMemo(() => {
    const out = new Map<string, PageContentSection>();
    for (const design of SECTION_DESIGNS) {
      out.set(design.id, {
        ...newSection(sections ?? [], design.id as SectionDesignId, doc),
        // Never the anchor of a section on the page.
        anchor: `insert-preview-${design.id}`,
      });
    }
    return out;
  }, [sections, doc]);
  const style = {
    background: concept.background,
    color: concept.color,
    fontFamily: conceptFontStack(
      concept.fontFamily,
      concept.fontRef,
      concept.fontId
    ),
  };
  const q = query.toLowerCase();
  const tiles = sectionTiles().filter(
    (tile) => !q || `${tile.label} ${tile.hint}`.toLowerCase().includes(q)
  );
  if (tiles.length === 0) {
    return null;
  }
  return (
    <div className="section-tiles" ref={ref}>
      {tiles.map((tile) => {
        const id = tile.value.slice(SECTION_INSERT.length);
        const sample = samples.get(id);
        const Icon = TYPE_ICON[id];
        return (
          <button
            {...libraryDrag(tile.value)}
            aria-label={`Insert ${tile.label} (${tile.hint})`}
            className="section-tile"
            data-kind={sample ? "design" : "type"}
            disabled={disabled}
            draggable={!disabled}
            key={tile.value}
            onClick={() => onInsert(tile.value)}
            title="Click to add at the end of the page, or drag onto the page"
            type="button"
          >
            {sample ? (
              <SectionPreview
                scale={scale}
                section={sample}
                style={style}
                width={width}
              />
            ) : (
              <span aria-hidden className="section-tile__icon">
                {Icon ? <Icon size={18} /> : null}
              </span>
            )}
            <strong className="section-tile__label">{tile.label}</strong>
          </button>
        );
      })}
    </div>
  );
}
