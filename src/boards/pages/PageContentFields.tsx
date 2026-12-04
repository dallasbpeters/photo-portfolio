import { useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import { ColorWell } from "../ColorWell";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { PageSectionStyleFields } from "./PageSectionStyleFields";
import { DraftField } from "./PageSiteFields";
import { SectionTextField } from "./SectionTextField";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;
export function PageContentFields({ editor }: { editor: Editor }) {
  const sections = editor.page.sections ?? [];
  const [selected, select] = useState("");
  const section = sections.find((s) => s.id === selected) ?? sections[0];
  const save = (all: PageContentSection[]) =>
    editor.write({ ...editor.resolved, sections: all });
  const change = (patch: Partial<PageContentSection>) =>
    save(sections.map((s) => (s.id === section.id ? { ...s, ...patch } : s)));
  return (
    <PageSection title="Page sections">
      <button
        className="page-builder__button"
        disabled={sections.length >= 32}
        onClick={() => {
          const id = crypto.randomUUID();
          save([
            ...sections,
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
            label="Placement"
            onChange={(v) => {
              if (v === "hero") {
                save(
                  sections.map((s) => {
                    if (s.id === section.id) {
                      return { ...s, placement: "hero" };
                    }
                    return s.placement === "hero"
                      ? { ...s, placement: "section" }
                      : s;
                  })
                );
              } else {
                change({ placement: v === "footer" ? "footer" : "section" });
              }
            }}
            options={[
              { label: "Below canvas", value: "section" },
              { label: "Hero on canvas", value: "hero" },
              { label: "Footer", value: "footer" },
            ]}
            value={section.placement}
          />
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
          <FramerBrandContext.Provider value={editor.doc ?? null}>
            {(["headingFont", "bodyFont"] as const).map((key) => (
              <FramerFontField
                key={key}
                onChange={(v) => change({ [key]: cleanSectionFont(v) })}
                title={key === "headingFont" ? "Heading font" : "Body font"}
                value={section[key] ?? {}}
              />
            ))}
          </FramerBrandContext.Provider>
          <ColorWell
            label="Section text color"
            onChange={(color) =>
              change({ bodyFont: { ...section.bodyFont, color } })
            }
            value={String(section.bodyFont?.color ?? editor.page.concept.color)}
          />
          <PageSectionStyleFields
            brandDoc={editor.doc}
            change={change}
            fallbackColor={editor.page.concept.background}
            section={section}
          />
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
  );
}
