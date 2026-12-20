import { createContext, type ReactNode, useContext, useState } from "react";
import type { usePageCanvas } from "../usePageCanvas";
import { SectionCmsDialog } from "./SectionCmsDialog";

/**
 * The one Section content dialog of the page builder, opened from a
 * section's row in Layers or from its fields. It lives here, above both
 * panels, so a change it makes (which redraws them) can't close it.
 */
const OpenSectionContent = createContext<((sectionId: string) => void) | null>(
  null
);

/** Opens a section's content dialog; null outside the page builder. */
export const useOpenSectionContent = () => useContext(OpenSectionContent);

export function SectionContentHost({
  children,
  editor,
}: {
  children: ReactNode;
  editor: ReturnType<typeof usePageCanvas>;
}) {
  const [sectionId, setSectionId] = useState<string | null>(null);
  const section = editor.page.sections?.find((s) => s.id === sectionId);
  return (
    <OpenSectionContent.Provider value={setSectionId}>
      {children}
      {section ? (
        <SectionCmsDialog
          editor={editor}
          onClose={() => setSectionId(null)}
          section={section}
        />
      ) : null}
    </OpenSectionContent.Provider>
  );
}
