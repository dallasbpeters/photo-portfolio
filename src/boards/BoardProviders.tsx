import type { ReactNode } from "react";
import { ActiveBrandProvider } from "./brand/ActiveBrand";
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
  return (
    <ModelsProvider>
      <ActiveBrandProvider boardId={boardId}>
        {colors ? (
          <ColorVarsProvider doc={colors}>{children}</ColorVarsProvider>
        ) : (
          children
        )}
      </ActiveBrandProvider>
    </ModelsProvider>
  );
}
