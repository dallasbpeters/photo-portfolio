import type { CSSProperties, ReactNode } from "react";
import { nodeStyleVars } from "../../../config/nodeStyle.js";
import { paletteProperties } from "../../../config/paletteBinding.js";
import { useActiveBrand } from "./ActiveBrand";
import "./NodeStyleScope.css";

/**
 * The active brand's node style (config/nodeStyle.ts), set as custom
 * properties around the canvas. Takes no space of its own (display:
 * contents), so the canvas lays out exactly as it did; the node stylesheets
 * read the properties, falling back to the board's look for any left unset.
 */
export function NodeStyleScope({ children }: { children: ReactNode }) {
  const doc = useActiveBrand()?.kit?.resolvedDoc ?? null;
  // The palette too: a color linked to it is var(--kit-…), defined here.
  const vars = {
    ...paletteProperties(doc?.palette),
    ...nodeStyleVars(doc?.nodeStyle ?? null),
  };
  return (
    <div className="node-style-scope" style={vars as CSSProperties}>
      {children}
    </div>
  );
}
