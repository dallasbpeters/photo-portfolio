import type { CSSProperties, ReactNode } from "react";
import { nodeStyleVars } from "../../../config/nodeStyle.js";
import { useActiveBrand } from "./ActiveBrand";
import "./NodeStyleScope.css";

/**
 * The active brand's node style (config/nodeStyle.ts), set as custom
 * properties around the canvas. Takes no space of its own (display:
 * contents), so the canvas lays out exactly as it did; the node stylesheets
 * read the properties, falling back to the board's look for any left unset.
 */
export function NodeStyleScope({ children }: { children: ReactNode }) {
  const style = useActiveBrand()?.kit?.resolvedDoc.nodeStyle ?? null;
  return (
    <div
      className="node-style-scope"
      style={nodeStyleVars(style) as CSSProperties}
    >
      {children}
    </div>
  );
}
