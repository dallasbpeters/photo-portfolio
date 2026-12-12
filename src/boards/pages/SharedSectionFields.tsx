import type { PageContentSection } from "../../../config/pageSections.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import {
  sharedSectionStyle,
  withSharedSectionStyle,
} from "../../../config/sectionShared.js";
import { ColorWell } from "../ColorWell";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { PageField, PageNumber } from "./PageFields";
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
        label="Content width (px, 0: full)"
        max={4000}
        min={0}
        onChange={(px) => apply({ maxWidth: px / 16 })}
        value={Math.round(shared.maxWidth * 16)}
      />
      <FramerBrandContext.Provider value={editor.doc ?? null}>
        <FramerFontField
          onChange={(v) => {
            const font = cleanSectionFont(v);
            if (font) {
              apply({ headingFont: font });
            }
          }}
          title="Heading font"
          value={shared.headingFont ?? {}}
        />
        <FramerFontField
          onChange={(v) => {
            const font = cleanSectionFont(v);
            if (font) {
              apply({ bodyFont: font });
            }
          }}
          title="Body font"
          value={shared.bodyFont ?? {}}
        />
        <FramerFontField
          onChange={(v) => {
            const font = cleanSectionFont(v);
            if (font) {
              apply({ eyebrowFont: font });
            }
          }}
          title="Eyebrow font"
          value={shared.eyebrowFont ?? {}}
        />
      </FramerBrandContext.Provider>
      <PageField label="Text color">
        <ColorWell
          label="Text color, every section"
          onChange={(color) => apply({ color })}
          value={shared.color ?? String(editor.page.concept.color)}
        />
      </PageField>
    </PageSection>
  );
}
