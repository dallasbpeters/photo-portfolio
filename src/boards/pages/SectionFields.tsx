import type { PageContentSection } from "../../../config/pageSections.js";
import { MAX_STORY_COLORS } from "../../../config/pageStory.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import { SlotFields } from "../../components/admin/ConceptSlotFields";
import { ColorWell } from "../ColorWell";
import { useBuilderMode } from "./builderMode";
import { SectionContentLine } from "./cms/SectionContentLine";
import { SectionFieldCms } from "./cms/SectionFieldCms";
import { SiteLinkSelect } from "./cms/SiteLinkSelect";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { HeadingSlotSwitch } from "./HeadingSlotSwitch";
import { PageSelect } from "./PageFields";
import { LayerDragScope } from "./PageLayerDrag";
import { PageSection } from "./PageSection";
import { PageSectionStyleFields } from "./PageSectionStyleFields";
import { DraftField } from "./PageSiteFields";
import { SectionTextField } from "./SectionTextField";
import { SkyFields } from "./SkyFields";
import { StageHeaderFields } from "./StageHeaderFields";
import { StoryFields } from "./StoryFields";
import { placedAs } from "./sectionInsert";
import type { usePageCanvas } from "./usePageCanvas";
import { intoSection, useWriteForPage } from "./useWriteForPage";
import { WriteForPage } from "./WriteForPage";

type Editor = ReturnType<typeof usePageCanvas>;

const FONT_TITLES = {
  bodyFont: "Body font",
  eyebrowFont: "Eyebrow font",
  headingFont: "Heading font",
} as const;

/**
 * One section's fields: its type, then what that type has (words, slot,
 * look; a Story's chapters; a Sky's clouds; the Stage header's cards). The
 * sidebar shows them for the section picked there; the canvas shows them in
 * a floating panel beside the section clicked (SectionPopover.tsx).
 */
export function SectionFields({
  editor,
  save,
  section,
  sections,
}: {
  editor: Editor;
  save: (all: PageContentSection[]) => void;
  section: PageContentSection;
  sections: PageContentSection[];
}) {
  const writer = useWriteForPage(editor);
  // Content mode: its words and links only; its type, fonts, slot layout
  // and look are Design's.
  const design = useBuilderMode() === "design";
  const change = (patch: Partial<PageContentSection>) =>
    save(sections.map((s) => (s.id === section.id ? { ...s, ...patch } : s)));
  return (
    <LayerDragScope>
      {design ? (
        <PageSelect
          label="Section type"
          onChange={(v) =>
            save(
              placedAs(
                sections,
                section.id,
                v,
                (editor.doc?.palette ?? [])
                  .map((p) => p.value)
                  .filter(Boolean)
                  .slice(0, MAX_STORY_COLORS)
              )
            )
          }
          options={[
            { label: "Hero (on the canvas)", value: "hero" },
            { label: "Content", value: "section" },
            { label: "Footer", value: "footer" },
            { label: "Stage header (menu)", value: "stage" },
            { label: "Story (particles on scroll)", value: "story" },
            { label: "Sky (clouds behind the page)", value: "sky" },
          ]}
          value={section.placement}
        />
      ) : null}
      {/* Where its content comes from: set in one place (Layers' CMS
          button, or here), the fields below showing the values. */}
      <SectionContentLine editor={editor} section={section} />
      {section.placement === "story" ? (
        <StoryFields change={change} editor={editor} section={section} />
      ) : null}
      {section.placement === "sky" ? (
        <SkyFields change={change} section={section} />
      ) : null}
      {section.placement === "stage" ? (
        <StageHeaderFields
          change={change}
          editor={editor}
          section={section}
          sections={sections}
        />
      ) : null}
      {["stage", "story", "sky"].includes(section.placement) ? null : (
        <>
          {design ? (
            <DraftField
              label="Section anchor"
              onCommit={(anchor) => change({ anchor })}
              value={section.anchor}
            />
          ) : null}
          <div className="stage-cms">
            <DraftField
              label="Eyebrow"
              onCommit={(eyebrow) => change({ eyebrow })}
              value={section.eyebrow}
            />
            <SectionFieldCms editor={editor} part="eyebrow" section={section} />
          </div>
          <div className="stage-cms">
            <DraftField
              label="Section heading"
              onCommit={(heading) => change({ heading })}
              value={section.heading}
            />
            <SectionFieldCms editor={editor} part="heading" section={section} />
          </div>
          {design ? (
            <HeadingSlotSwitch
              brandDoc={editor.doc}
              onChange={(headingSlot) => change({ headingSlot })}
              slot={section.headingSlot}
            />
          ) : null}
          <div className="stage-cms">
            <SectionTextField
              key={section.id}
              save={(body) => change({ body })}
              value={section.body}
            />
            <SectionFieldCms editor={editor} part="body" section={section} />
          </div>
          <div className="stage-cms">
            <DraftField
              label="Link text"
              onCommit={(linkLabel) => change({ linkLabel })}
              value={section.linkLabel}
            />
            <SectionFieldCms
              editor={editor}
              part="linkLabel"
              section={section}
            />
          </div>
          <div className="stage-cms">
            <DraftField
              label="Link destination"
              onCommit={(href) => change({ href })}
              value={section.href}
            />
            <SectionFieldCms editor={editor} part="link" section={section} />
          </div>
          <SiteLinkSelect
            label="Or link to a page or CMS item"
            onChange={(href) => change({ href: href ?? "" })}
            value={section.href}
          />
          <WriteForPage
            busy={writer.busy}
            onWrite={(note) => {
              const at = sections.findIndex((s) => s.id === section.id);
              void writer.write(
                section,
                {
                  after: sections.slice(at + 1),
                  before: sections.slice(0, at),
                },
                intoSection(section.id),
                "",
                note
              );
            }}
          />
          {design ? (
            <>
              <PageSection
                open={false}
                title="This section's own fonts and color"
              >
                <FramerBrandContext.Provider value={editor.doc ?? null}>
                  {(["eyebrowFont", "headingFont", "bodyFont"] as const).map(
                    (key) => (
                      <FramerFontField
                        key={key}
                        onChange={(v) => change({ [key]: cleanSectionFont(v) })}
                        title={FONT_TITLES[key]}
                        value={section[key] ?? {}}
                      />
                    )
                  )}
                </FramerBrandContext.Provider>
                <ColorWell
                  label="Section text color"
                  onChange={(color) =>
                    change({ bodyFont: { ...section.bodyFont, color } })
                  }
                  value={String(
                    section.bodyFont?.color ?? editor.page.concept.color
                  )}
                />
              </PageSection>
              <SlotFields
                brandDoc={editor.doc}
                depth={-1}
                label="Section slot"
                listLabel="In the section"
                onChange={(slot) => change({ slot })}
                slot={section.slot ?? { elements: [] }}
              />
              <PageSectionStyleFields
                brandDoc={editor.doc}
                change={change}
                fallbackColor={editor.page.concept.background}
                section={section}
              />
            </>
          ) : null}
        </>
      )}
      {design ? (
        <button
          className="page-builder__button"
          onClick={() => save(sections.filter((s) => s.id !== section.id))}
          type="button"
        >
          Remove section
        </button>
      ) : null}
    </LayerDragScope>
  );
}
