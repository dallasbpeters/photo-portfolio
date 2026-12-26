import type { ReactNode } from "react";
import { KitEditorLayout } from "../../_panels/panels";

/**
 * One brand kit: its pages share the kit being edited and its save state,
 * so the layout stays mounted as they change (KitEditorLayout.tsx).
 */
export default function KitLayout({ children }: { children: ReactNode }) {
  return <KitEditorLayout>{children}</KitEditorLayout>;
}
