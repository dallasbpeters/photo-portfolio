import { useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import { defaultSky } from "../../../config/pageSky.js";
import { defaultStory, MAX_STORY_COLORS } from "../../../config/pageStory.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import { styledLikeThePage } from "../../../config/sectionShared.js";
import { SlotFields } from "../../components/admin/ConceptSlotFields";
import { ColorWell } from "../ColorWell";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { PageSectionStyleFields } from "./PageSectionStyleFields";
import { DraftField } from "./PageSiteFields";
import { SectionTextField } from "./SectionTextField";
import { SharedSectionFields } from "./SharedSectionFields";
import { SkyFields } from "./SkyFields";
import { StageHeaderFields } from "./StageHeaderFields";
import { StoryFields } from "./StoryFields";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/**
 * The sections with one given a new placement. A page has one hero and one
 * Stage header: taking either moves the one that had it below the canvas.
 */
const placedAs = (
  sections: PageContentSection[],
  id: string,
  value: string,
  /** A new Story's particle colors: the brand kit's. */
  storyColors: string[] = []
): PageContentSection[] => {
  const placement: PageContentSection["placement"] =
    value === "hero" ||
    value === "stage" ||
    value === "footer" ||
    value === "story" ||
    value === "sky"
      ? value
      : "section";
  const single =
    placement === "hero" || placement === "stage" || placement === "sky";
  return sections.map((s) => {
    if (s.id === id) {
      return {
        ...s,
        placement,
        ...(placement === "stage" ? { stage: s.stage ?? {} } : {}),
        ...(placement === "story"
          ? { story: s.story ?? { ...defaultStory(), colors: storyColors } }
          : {}),
        ...(placement === "sky" ? { sky: s.sky ?? defaultSky() } : {}),
      };
    }
    return single && s.placement === placement
      ? { ...s, placement: "section" }
      : s;
  });
};
export function PageContentFields({ editor }: { editor: Editor }) {
  const sections = editor.page.sections ?? [];
  const [selected, select] = useState("");
  const section = sections.find((s) => s.id === selected) ?? sections[0];
  const save = (all: PageContentSection[]) =>
    editor.write({ ...editor.resolved, sections: all });
  const change = (patch: Partial<PageContentSection>) =>
    save(sections.map((s) => (s.id === section.id ? { ...s, ...patch } : s)));
  return (
    <>
      {sections.length > 0 ? (
        <SharedSectionFields editor={editor} save={save} sections={sections} />
      ) : null}
      <PageSection title="Page sections">
        <button
          className="page-builder__button"
          disabled={sections.length >= 32}
          onClick={() => {
            const id = crypto.randomUUID();
            // A new section takes the page's section style.
            save([
              ...sections,
              styledLikeThePage(
                {
                  anchor: `section-${sections.length + 1}`,
                  body: "",
                  eyebrow: "",
                  heading: "New section",
                  href: "",
                  id,
                  linkLabel: "",
                  placement: "section",
                },
                sections
              ),
            ]);
            select(id);
          }}
          type="button"
        >
          Add page section
        </button>
        {section ? (
          <>
            <PageSelect
              label="Edit section"
              onChange={select}
              options={sections.map((s) => ({
                label: s.heading || s.anchor,
                value: s.id,
              }))}
              value={section.id}
            />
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
                <DraftField
                  label="Section anchor"
                  onCommit={(anchor) => change({ anchor })}
                  value={section.anchor}
                />
                <DraftField
                  label="Eyebrow"
                  onCommit={(eyebrow) => change({ eyebrow })}
                  value={section.eyebrow}
                />
                <DraftField
                  label="Section heading"
                  onCommit={(heading) => change({ heading })}
                  value={section.heading}
                />
                <SectionTextField
                  key={section.id}
                  save={(body) => change({ body })}
                  value={section.body}
                />
                <DraftField
                  label="Link text"
                  onCommit={(linkLabel) => change({ linkLabel })}
                  value={section.linkLabel}
                />
                <DraftField
                  label="Link destination"
                  onCommit={(href) => change({ href })}
                  value={section.href}
                />
                <PageSection
                  open={false}
                  title="This section's own fonts and color"
                >
                  <FramerBrandContext.Provider value={editor.doc ?? null}>
                    {(["headingFont", "bodyFont"] as const).map((key) => (
                      <FramerFontField
                        key={key}
                        onChange={(v) => change({ [key]: cleanSectionFont(v) })}
                        title={
                          key === "headingFont" ? "Heading font" : "Body font"
                        }
                        value={section[key] ?? {}}
                      />
                    ))}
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
            )}
            <button
              className="page-builder__button"
              onClick={() => save(sections.filter((s) => s.id !== section.id))}
              type="button"
            >
              Remove section
            </button>
          </>
        ) : null}
      </PageSection>
    </>
  );
}
