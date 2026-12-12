import { layerText } from "../../../config/conceptKinds.js";
import { kindLabel } from "../../components/admin/ConceptControls";
import { ReviewConceptElementFields } from "../../components/admin/ReviewConceptElementFields";
import { ContentOnly } from "../../components/admin/stackPanel";
import { CmsLayerFields } from "./cms/CmsLayerFields";
import { PageSelectedHead } from "./PageSelectedHead";
import { PageLinkFields } from "./PageSiteFields";
import type { usePageCanvas } from "./usePageCanvas";

/**
 * The selected layer in Content mode: what it says, where it goes, and what
 * reads the CMS. Nothing of its look, which Design mode holds.
 */
export function PageContentSettings({
  editor,
}: {
  editor: ReturnType<typeof usePageCanvas>;
}) {
  const { element, box, doc, removeSelected, patchElement } = editor;
  if (!element) {
    return null;
  }
  return (
    <>
      <PageSelectedHead
        kind={kindLabel(element.kind)}
        name={layerText(element)}
        onDuplicate={() => editor.duplicateSelected()}
        onRemove={removeSelected}
        removeLabel={box ? "Remove component" : "Remove item"}
      />
      <ContentOnly.Provider value>
        <ReviewConceptElementFields
          brandDoc={doc}
          element={element}
          initiallyOpen
          key={element.id}
          onChange={patchElement}
          showAllProps
        />
      </ContentOnly.Provider>
      <PageLinkFields editor={editor} id={element.id} />
      <CmsLayerFields editor={editor} />
    </>
  );
}
