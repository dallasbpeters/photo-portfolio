import { Search } from "lucide-react";
import { useState } from "react";
import type { ConceptStyle } from "../../../config/conceptStyle.js";
import { isKitModel, type KitShader } from "../../../config/kitShaders.js";
import { groupKitVariants } from "../../../config/kitVariants.js";
import {
  ELEMENT_KINDS,
  type ReviewConceptElementKind,
} from "../../../config/reviewConcept.js";
import { kindLabel } from "../../components/admin/ConceptControls";
import { useBrandKits } from "../../hooks/useBrandKits";
import { ALL_SHADERS } from "../shaders/shaderConfig";
import { PageFramerInsert } from "./PageFramerFields";
import { PageKitTiles } from "./PageKitTiles";
import { PageSection } from "./PageSection";
import { PageSectionTiles } from "./PageSectionTiles";
import { libraryDrag } from "./pageLibraryDrag";
import { sectionTiles } from "./sectionInsert";
import { SITE_COMPONENT, useSiteComponents } from "./siteComponents";
import type { usePageCanvas } from "./usePageCanvas";

/**
 * The Insert tab: everything that can go on the page, as tiles. Click a tile
 * to drop it at the next free spot, or drag it to where it should sit.
 * Brand kit components come first, because they are what a site is built
 * from; the plain elements and shaders follow.
 */

/** Library values for shaders: a kit shader by id, a stock one by name. */
export const KIT_SHADER = "shader-kit:";
export const STOCK_SHADER = "shader:";

const BASIC_KINDS = ELEMENT_KINDS.filter(
  (kind) => kind !== "canvas" && kind !== "shader" && kind !== "framer"
);

interface Tile {
  hint: string;
  label: string;
  value: string;
}

function TileGrid({
  disabled,
  onInsert,
  tiles,
}: {
  disabled: boolean;
  onInsert: (value: string) => void;
  tiles: Tile[];
}) {
  return (
    <div className="page-builder__tiles">
      {tiles.map((tile) => (
        <button
          {...libraryDrag(tile.value)}
          aria-label={
            tile.hint
              ? `Insert ${tile.label} (${tile.hint})`
              : `Insert ${tile.label}`
          }
          className="page-builder__tile"
          disabled={disabled}
          draggable={!disabled}
          key={tile.value}
          onClick={() => onInsert(tile.value)}
          title="Click to add, or drag onto the page"
          type="button"
        >
          <strong>{tile.label}</strong>
          {tile.hint ? <span>{tile.hint}</span> : null}
        </button>
      ))}
    </div>
  );
}

const matches = (query: string, tile: Tile) =>
  !query ||
  `${tile.label} ${tile.hint}`.toLowerCase().includes(query.toLowerCase());

export function PageInsertPanel({
  canvasComponents,
  canvasError,
  disabled,
  editor,
  kitShaders,
  onInsert,
  styles,
}: {
  canvasComponents: { id: string; name: string }[];
  canvasError: boolean;
  disabled: boolean;
  /** The page, so each section design is drawn as it would land on it. */
  editor?: ReturnType<typeof usePageCanvas>;
  kitShaders: KitShader[];
  onInsert: (value: string) => void;
  styles: ConceptStyle[];
}) {
  const [query, setQuery] = useState("");
  const { refresh } = useBrandKits();
  const kitTiles: Tile[] = groupKitVariants(styles).flatMap(
    ({ id: kind, variants }) =>
      variants.map((style) => ({
        hint: kindLabel(kind),
        label: style.name,
        value: style.id,
      }))
  );
  const canvasTiles: Tile[] = canvasComponents.map((component) => ({
    hint: "Canvas",
    label: component.name,
    value: `canvas:${component.id}`,
  }));
  const basicTiles: Tile[] = [
    { hint: "", label: "Stateful component", value: "stateful-component" },
    ...BASIC_KINDS.map((kind: ReviewConceptElementKind) => ({
      hint: "",
      label: kind === "group" ? "Layout group" : kindLabel(kind),
      value: kind,
    })),
  ];
  const shaderTiles: Tile[] = [
    ...kitShaders
      .filter((shader) => !isKitModel(shader))
      .map((shader) => ({
        hint: "Kit shader",
        label: shader.name,
        value: `${KIT_SHADER}${shader.id}`,
      })),
    ...ALL_SHADERS.map((shader) => ({
      hint: "Shader",
      label: shader.name,
      value: `${STOCK_SHADER}${shader.name}`,
    })),
  ];
  const siteTiles: Tile[] = (useSiteComponents()?.components ?? []).map(
    (component) => ({
      hint: "Component",
      label: component.info.name,
      value: `${SITE_COMPONENT}${component.id}`,
    })
  );
  const sections = [
    // First: a page is built from sections, and the lists below are long.
    { open: true, tiles: sectionTiles(), title: "Sections" },
    { open: true, tiles: siteTiles, title: "Site components" },
    { open: true, tiles: kitTiles, title: "Brand components" },
    { open: true, tiles: canvasTiles, title: "Canvas components" },
    { open: true, tiles: basicTiles, title: "Elements" },
    { open: false, tiles: shaderTiles, title: "Shaders" },
  ];
  return (
    <div className="page-builder__insert-panel">
      <label className="page-builder__search">
        <Search aria-hidden size={14} />
        <input
          aria-label="Search components"
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => void refresh()}
          placeholder="Search"
          type="search"
          value={query}
        />
      </label>
      {sections.map((section) => {
        const tiles = section.tiles.filter((tile) => matches(query, tile));
        if (section.title === "Brand components" && editor && tiles.length) {
          // In the kit's order, each drawn as itself.
          const shown = new Set(tiles.map((tile) => tile.value));
          return (
            <PageSection key="Brand components" open title="Brand components">
              <PageKitTiles
                disabled={disabled}
                doc={editor.doc ?? null}
                onInsert={onInsert}
                styles={groupKitVariants(styles)
                  .flatMap((group) => group.variants)
                  .filter((style) => shown.has(style.id))}
              />
            </PageSection>
          );
        }
        if (section.title === "Sections" && editor && tiles.length) {
          return (
            <PageSection key="Sections" open title="Sections">
              <PageSectionTiles
                disabled={disabled}
                editor={editor}
                onInsert={onInsert}
                query={query}
              />
            </PageSection>
          );
        }
        return tiles.length ? (
          <PageSection
            key={section.title}
            open={Boolean(query) || section.open}
            title={section.title}
          >
            <TileGrid disabled={disabled} onInsert={onInsert} tiles={tiles} />
          </PageSection>
        ) : null;
      })}
      <PageFramerInsert disabled={disabled} onInsert={onInsert} />
      {canvasError ? (
        <p className="page-builder__hint" role="status">
          Couldn't load canvas components.
        </p>
      ) : null}
      {kitTiles.length ? null : (
        <p className="page-builder__hint">
          Choose a brand kit in the page settings to insert its components.
        </p>
      )}
    </div>
  );
}
