import { type DragEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import type { PaletteEntry } from "../../../config/brandKit.js";
import type { KitIconSet } from "../../../config/kitIcons.js";
import {
  ICON_PLACED_SIDE,
  type IconGround,
  iconColors,
  iconUrl,
  iconUrlNow,
  kitIconFile,
} from "../brand/kitIconPlace";
import { BOARD_IMAGE_TYPE } from "../itemOutput";
import { svgDataUrl } from "../svgEditor/newSvg";

/**
 * The kit's icons in the Brand panel, drawn in the kit's colors. Click one to
 * put it on the board, or drag it to where it should go. Light and Dark pick
 * what it will sit on: the kit's ink line, or its paper line for dark grounds.
 */

export interface DockIcon {
  altText: string;
  url: string;
}

const GROUNDS: { id: IconGround; label: string }[] = [
  { id: "light", label: "On light" },
  { id: "dark", label: "On dark" },
];

export function BrandDockIcons({
  onAddIcon,
  palette,
  set,
}: {
  /** Absent where icons can't be placed, which hides the section. */
  onAddIcon?: (icon: DockIcon) => void;
  palette: PaletteEntry[];
  set?: KitIconSet | null;
}) {
  const [ground, setGround] = useState<IconGround>("light");
  const { ink, paper } = iconColors(palette);
  const icons = useMemo(
    () =>
      set
        ? set.icons.map((icon) => ({
            icon,
            svg: kitIconFile(set, icon, palette, ground),
          }))
        : [],
    [set, palette, ground]
  );
  if (!onAddIcon || icons.length === 0) {
    return null;
  }

  const add = async (svg: string, altText: string) => {
    try {
      onAddIcon({ altText, url: await iconUrl(svg) });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not add that icon"
      );
    }
  };

  const beginDrag = (e: DragEvent, svg: string) => {
    const url = iconUrlNow(svg);
    if (!url) {
      // Only an unusually large icon gets here, while it is being stored.
      e.preventDefault();
      toast("Getting that icon ready. Drag it again in a moment.");
      return;
    }
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData(
      BOARD_IMAGE_TYPE,
      JSON.stringify({ height: ICON_PLACED_SIDE, url, width: ICON_PLACED_SIDE })
    );
    // Dropped outside the board, it hands over the SVG itself.
    e.dataTransfer.setData("text/plain", svg);
  };

  return (
    <section>
      <div className="brand-dock__label-row">
        <h4 className="brand-dock__label">Icons</h4>
        <div className="brand-dock__switch">
          {GROUNDS.map((g) => (
            <button
              aria-pressed={ground === g.id}
              className="brand-dock__switch-option"
              key={g.id}
              onClick={() => setGround(g.id)}
              type="button"
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>
      <div className="brand-dock__grid brand-dock__grid--icons">
        {icons.map(({ icon, svg }) => (
          <button
            className="brand-dock__tile brand-dock__tile--icon"
            draggable
            key={icon.name}
            onClick={() => void add(svg, icon.use ?? icon.name)}
            onDragStart={(e) => beginDrag(e, svg)}
            onFocus={() => void iconUrl(svg).catch(() => null)}
            onPointerEnter={() => void iconUrl(svg).catch(() => null)}
            style={{ background: ground === "dark" ? ink : paper }}
            title={`${icon.name}${icon.use ? ` · ${icon.use}` : ""} — click or drag onto the board`}
            type="button"
          >
            <img
              alt={icon.name}
              draggable={false}
              height={ICON_PLACED_SIDE}
              src={svgDataUrl(svg)}
              width={ICON_PLACED_SIDE}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
