import { ImageIcon, Palette, Sparkles, Type } from "lucide-react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { BoardItem } from "../../types";
import { ColorWell } from "../ColorWell";
import { ComponentsSection } from "./components/ComponentsSection";
import type { useComponents } from "./components/useComponents";
import { FoldSection } from "./FoldSection";
import { GenerateImage } from "./GenerateImage";
import { LayersList } from "./LayersList";
import { ShapePicker } from "./ShapePicker";
import type { useLayerSelection } from "./selection";
import type { useEditorCommands } from "./useEditorCommands";

/**
 * The frame editor's one panel: what to add, the brand (layout, brand
 * check, copy, language), the background, components and the layers. Each part folds to its title (FoldSection), so on a laptop the
 * layers list can have the height the rest was taking.
 */
export function CreativeRail({
  background,
  brandPanel,
  backgroundFill,
  chosen,
  cmd,
  comps,
  frame,
  items,
  layers,
  onChange,
  onEditComponent,
  onSelect,
  selection,
  setBackground,
  setShowBrand,
  setShowGenerate,
  setStudio,
  showBrand,
  showGenerate,
  studio,
}: {
  background: BoardItem | null;
  /** The brand's sections (BrandPanel), folded in under Add. */
  brandPanel: ReactNode;
  backgroundFill: string;
  chosen: BoardItem[];
  cmd: ReturnType<typeof useEditorCommands>;
  comps: ReturnType<typeof useComponents>;
  frame: BoardItem;
  items: BoardItem[];
  layers: BoardItem[];
  onChange: (next: BoardItem[]) => void;
  onEditComponent: (item: BoardItem) => void;
  onSelect: (id: string) => void;
  selection: ReturnType<typeof useLayerSelection>;
  setBackground: (fill: string) => void;
  setShowBrand: Dispatch<SetStateAction<boolean>>;
  setShowGenerate: Dispatch<SetStateAction<boolean>>;
  setStudio: Dispatch<SetStateAction<string | null>>;
  showBrand: boolean;
  showGenerate: boolean;
  studio: string | null;
}) {
  return (
    <aside className="creative__rail">
      <FoldSection id="rail-add" title="Add">
        <div className="creative__adds">
          <button
            className="creative__add"
            onClick={() => cmd.text("headline")}
            title="Headline (T)"
            type="button"
          >
            <Type size={16} /> Headline
          </button>
          <button
            className="creative__add"
            onClick={() => cmd.text("body")}
            title="Body text (⇧T)"
            type="button"
          >
            <Type size={13} /> Body text
          </button>
          <ShapePicker onPick={cmd.shape} />
          <button
            aria-pressed={showBrand}
            className="creative__add"
            onClick={() => setShowBrand((v) => !v)}
            type="button"
          >
            <ImageIcon size={16} /> Images
          </button>
          <button
            aria-pressed={showGenerate}
            className="creative__add"
            onClick={() => setShowGenerate((v) => !v)}
            type="button"
          >
            <Sparkles size={16} /> Generate
          </button>
          <button
            aria-pressed={studio !== null}
            className="creative__add"
            onClick={() => setStudio((v) => (v ? null : "gradient"))}
            title="Backgrounds, patterns, shapes, color and type (⇧S)"
            type="button"
          >
            <Palette size={16} /> Studio
          </button>
        </div>
        {showGenerate ? (
          <GenerateImage
            background={background}
            frame={frame}
            items={items}
            layers={layers}
            onChange={(next, id) => {
              onChange(next);
              onSelect(id);
            }}
          />
        ) : null}
      </FoldSection>
      {brandPanel}
      <FoldSection id="rail-background" title="Background">
        <div className="creative__background">
          <ColorWell
            bindPalette
            label="Background"
            onChange={setBackground}
            value={backgroundFill}
          />
          <span>Background</span>
        </div>
        <p className="creative__hint">
          Drop image files on the artboard to add them.
        </p>
      </FoldSection>
      <ComponentsSection
        chosen={chosen}
        comps={comps}
        onEdit={onEditComponent}
      />
      <FoldSection id="rail-layers" title="Layers">
        <LayersList
          layers={layers}
          onDrop={cmd.dropInList}
          onSelect={selection.select}
          selectedIds={selection.ids}
        />
      </FoldSection>
    </aside>
  );
}
