import {
  Blocks,
  ImageIcon,
  Layers,
  PaintBucket,
  Palette,
  Plus,
  Sparkles,
  Type,
} from "lucide-react";
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useState,
} from "react";
import type { BoardItem } from "../../types";
import { ColorWell } from "../ColorWell";
import { ComponentsSection } from "./components/ComponentsSection";
import type { useComponents } from "./components/useComponents";
import { GenerateImage } from "./GenerateImage";
import { LayersList } from "./LayersList";
import { ShapePicker } from "./ShapePicker";
import type { useLayerSelection } from "./selection";
import type { useEditorCommands } from "./useEditorCommands";
import type { usePanelWidths } from "./usePanelWidths";

type Tab = "add" | "brand" | "background" | "components" | "layers";

const TABS: { icon: ReactNode; id: Tab; label: string }[] = [
  { icon: <Plus size={18} />, id: "add", label: "Add" },
  { icon: <Palette size={18} />, id: "brand", label: "Brand" },
  { icon: <PaintBucket size={18} />, id: "background", label: "Background" },
  { icon: <Blocks size={18} />, id: "components", label: "Components" },
  { icon: <Layers size={18} />, id: "layers", label: "Layers" },
];

const TAB_KEY = "creative-editor:tab";

const readTab = (): Tab => {
  try {
    const stored = localStorage.getItem(TAB_KEY);
    return TABS.some((t) => t.id === stored) ? (stored as Tab) : "add";
  } catch {
    return "add";
  }
};

/**
 * The frame editor's left side: a slim strip of icons, and beside it the one
 * panel the picked icon opens: what to add, the brand (logos, layout, brand
 * check, copy, language), the background, components or the layers. The
 * picked icon pressed again folds the panel away, leaving the strip.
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
  panels,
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
  /** The panel widths: whether the panel beside the strip is open. */
  panels: ReturnType<typeof usePanelWidths>;
  selection: ReturnType<typeof useLayerSelection>;
  setBackground: (fill: string) => void;
  setShowBrand: Dispatch<SetStateAction<boolean>>;
  setShowGenerate: Dispatch<SetStateAction<boolean>>;
  setStudio: Dispatch<SetStateAction<string | null>>;
  showBrand: boolean;
  showGenerate: boolean;
  studio: string | null;
}) {
  const [tab, setTab] = useState<Tab>(readTab);
  const open = panels.panels.leftOpen;
  const pick = (next: Tab) => {
    if (next === tab && open) {
      panels.toggle("left");
      return;
    }
    setTab(next);
    try {
      localStorage.setItem(TAB_KEY, next);
    } catch {
      // Private windows can refuse storage; the tab still holds for now.
    }
    if (!open) {
      panels.toggle("left");
    }
  };
  const label = TABS.find((t) => t.id === tab)?.label ?? "";
  return (
    <aside className="creative__rail creative__rail--tabbed">
      <nav aria-label="Panels" className="creative__tabs">
        {TABS.map((t) => (
          <button
            aria-pressed={open && t.id === tab}
            className="creative__tab"
            key={t.id}
            onClick={() => pick(t.id)}
            title={t.label}
            type="button"
          >
            {t.icon}
            <span className="creative__tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
      <section aria-label={label} className="creative__tab-panel">
        <div className="creative__tab-body" hidden={tab !== "add"}>
          <h2 className="creative__tab-title">Add</h2>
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
          <p className="creative__hint">
            Drop image files on the artboard to add them.
          </p>
        </div>
        <div className="creative__tab-body" hidden={tab !== "brand"}>
          {brandPanel}
        </div>
        <div className="creative__tab-body" hidden={tab !== "background"}>
          <h2 className="creative__tab-title">Background</h2>
          <div className="creative__background">
            <ColorWell
              bindPalette
              label="Background"
              onChange={setBackground}
              value={backgroundFill}
            />
            <span>Background</span>
          </div>
        </div>
        <div className="creative__tab-body" hidden={tab !== "components"}>
          <ComponentsSection
            chosen={chosen}
            comps={comps}
            onEdit={onEditComponent}
          />
        </div>
        <div className="creative__tab-body" hidden={tab !== "layers"}>
          <h2 className="creative__tab-title">Layers</h2>
          <LayersList
            layers={layers}
            onDrop={cmd.dropInList}
            onSelect={selection.select}
            selectedIds={selection.ids}
          />
        </div>
      </section>
    </aside>
  );
}
