import type { PageContentSection } from "../../../config/pageSections.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import {
  sharedSectionStyle,
  withSharedSectionStyle,
} from "../../../config/sectionShared.js";
import { ColorWell } from "../ColorWell";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { PageNumber } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/**
 * The page's section style, in one place: the words' width, the heading and
 * body fonts and the text color, for every section and the menu's cards at
 * once. A section can still be set by itself, under its own fields.
 */
export function SharedSectionFields({
  editor,
  save,
  sections,
}: {
  editor: Editor;
  save: (all: PageContentSection[]) => void;
  sections: PageContentSection[];
}) {
  const shared = sharedSectionStyle(sections);
  const apply = (patch: Parameters<typeof withSharedSectionStyle>[1]) =>
    save(withSharedSectionStyle(sections, patch));
  return (
    <PageSection title="All sections">
      <p className="page-builder__hint">
        Set once for every section and the menu's cards.
      </p>
      <PageNumber
        label="Text width (rem)"
        max={160}
        min={16}
        onChange={(maxWidth) => apply({ maxWidth })}
        value={shared.maxWidth}
      />
      <FramerBrandContext.Provider value={editor.doc ?? null}>
        <FramerFontField
          onChange={(v) => {
            const font = cleanSectionFont(v);
            if (font) {
              apply({ headingFont: font });
            }
          }}
          title="Heading font (all sections)"
          value={shared.headingFont ?? {}}
        />
        <FramerFontField
          onChange={(v) => {
            const font = cleanSectionFont(v);
            if (font) {
              apply({ bodyFont: font });
            }
          }}
          title="Body font (all sections)"
          value={shared.bodyFont ?? {}}
        />
        <FramerFontField
          onChange={(v) => {
            const font = cleanSectionFont(v);
            if (font) {
              apply({ eyebrowFont: font });
            }
          }}
          title="Eyebrow font (all sections)"
          value={shared.eyebrowFont ?? {}}
        />
      </FramerBrandContext.Provider>
      <ColorWell
        label="Text color (all sections)"
        onChange={(color) => apply({ color })}
        value={shared.color ?? String(editor.page.concept.color)}
      />
    </PageSection>
  );
}
