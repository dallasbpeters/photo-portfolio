import type { ReactNode } from "react";
import type { BoardItem } from "../types";
import { ActiveBrandProvider, useActiveBrand } from "./brand/ActiveBrand";
import {
  type ColorVarsDoc,
  ColorVarsProvider,
} from "./colorVars/ColorVarsContext";
import { ModelsProvider } from "./ModelsContext";
import { BoardPagesProvider } from "./pages/BoardPages";
import { SiteCmsProvider } from "./pages/cms/SiteCms";

/** Everything a board's tree reads from context, in one wrapper. */
export function BoardProviders({
  boardId,
  children,
  colors,
  items = [],
}: {
  boardId: string;
  children: ReactNode;
  /** The board's color variables, where the board can be edited. */
  colors?: ColorVarsDoc;
  /** The board's items, for the site's pages that links can pick. */
  items?: readonly BoardItem[];
}) {
  const withCms = (
    <SiteCmsProvider boardId={boardId}>
      <BoardPagesProvider items={items}>{children}</BoardPagesProvider>
    </SiteCmsProvider>
  );
  const inner = colors ? (
    <ColorVarsProvider doc={colors}>{withCms}</ColorVarsProvider>
  ) : (
    withCms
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
