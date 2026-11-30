import type { ReactNode } from "react";
import { ActiveBrandProvider, useActiveBrand } from "./brand/ActiveBrand";
import {
  type ColorVarsDoc,
  ColorVarsProvider,
} from "./colorVars/ColorVarsContext";
import { ModelsProvider } from "./ModelsContext";

/** Everything a board's tree reads from context, in one wrapper. */
export function BoardProviders({
  boardId,
  children,
  colors,
}: {
  boardId: string;
  children: ReactNode;
  /** The board's color variables, where the board can be edited. */
  colors?: ColorVarsDoc;
}) {
  const inner = colors ? (
    <ColorVarsProvider doc={colors}>{children}</ColorVarsProvider>
  ) : (
    children
  );
  // One brand choice per board: a provider already above (the editor's,
  // so its own hooks see the brand) is used, not shadowed by a second.
  const outer = useActiveBrand();
  return (
    <ModelsProvider>
      {outer ? (
        inner
      ) : (
        <ActiveBrandProvider boardId={boardId}>{inner}</ActiveBrandProvider>
      )}
    </ModelsProvider>
  );
}
