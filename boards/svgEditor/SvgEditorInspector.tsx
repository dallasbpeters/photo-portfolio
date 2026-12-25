import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import ArtboardIcon from "@hugeicons-pro/core-stroke-sharp/ArtboardIcon";
import Layers01Icon from "@hugeicons-pro/core-stroke-sharp/Layers01Icon";
import Settings03Icon from "@hugeicons-pro/core-stroke-sharp/Settings03Icon";
import { type ReactNode, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";

/**
 * The SVG editor's right panel: fixed to the right edge, full height, so it
 * never covers the drawing and is always in the same place. Three tabs, as
 * icons: the selection's properties, the layers, and the artboard.
 */

type Tab = "properties" | "layers" | "artboard";

const TABS: { icon: IconSvgElement; id: Tab; label: string }[] = [
  { icon: Settings03Icon, id: "properties", label: "Properties" },
  { icon: Layers01Icon, id: "layers", label: "Layers" },
  { icon: ArtboardIcon, id: "artboard", label: "Artboard" },
];

const TAB_KEY = "svg-editor:tab";

const savedTab = (): Tab => {
  const saved = localStorage.getItem(TAB_KEY);
  return TABS.some((t) => t.id === saved) ? (saved as Tab) : "properties";
};

export function SvgEditorInspector({
  actions,
  artboard,
  layers,
  properties,
  title,
}: {
  /** Cancel and Save, at the foot of the panel. */
  actions: ReactNode;
  /** The document's size, viewBox and images: SvgEditorDocument. */
  artboard: ReactNode;
  layers: ReactNode;
  /** The selection's settings: SvgEditorPanel. */
  properties: ReactNode;
  title: string;
}) {
  const [tab, setTab] = useState<Tab>(savedTab);
  const pick = (next: Tab) => {
    localStorage.setItem(TAB_KEY, next);
    setTab(next);
  };
  return (
    <aside aria-label="SVG settings" className="svg-editor-inspector">
      <header className="svg-editor-inspector__head">
        <span className="svg-editor-inspector__title" title={title}>
          {title}
        </span>
        <div
          aria-label="Panels"
          className="svg-editor-inspector__tabs"
          role="tablist"
        >
          {TABS.map(({ icon, id, label }) => (
            <Tooltip content={label} key={id} side="bottom">
              <button
                aria-label={label}
                aria-selected={tab === id}
                className="svg-editor-inspector__tab"
                onClick={() => pick(id)}
                role="tab"
                type="button"
              >
                <HugeiconsIcon icon={icon} size={16} />
              </button>
            </Tooltip>
          ))}
        </div>
      </header>
      <div className="svg-editor-inspector__body" role="tabpanel">
        {tab === "properties" ? properties : null}
        {tab === "layers" ? layers : null}
        {tab === "artboard" ? artboard : null}
      </div>
      <footer className="svg-editor-inspector__actions">{actions}</footer>
    </aside>
  );
}
