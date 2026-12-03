import { useState } from "react";
import { isKitModel } from "../../../config/kitShaders.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import { ColorWell } from "../ColorWell";
import { ALL_SHADERS, newShaderConfig } from "../shaders/shaderConfig";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { PageNumber, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { DraftField } from "./PageSiteFields";
import { SectionTextField } from "./SectionTextField";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;
const sources = ALL_SHADERS.filter((x) => !x.requiresChild);
export function PageContentFields({ editor }: { editor: Editor }) {
  const sections = editor.page.sections ?? [];
  const [selected, select] = useState("");
  const section = sections.find((s) => s.id === selected) ?? sections[0];
  const save = (all: PageContentSection[]) =>
    editor.write({ ...editor.resolved, sections: all });
  const change = (patch: Partial<PageContentSection>) =>
    save(sections.map((s) => (s.id === section.id ? { ...s, ...patch } : s)));
  const kits = (editor.doc?.shaders ?? []).filter((s) => !isKitModel(s));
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
          <PageSelect
            label="Section shader"
            onChange={(id) => {
              const stock = sources.find((s) => `stock-${s.name}` === id);
              change({
                shader: stock
                  ? { ...newShaderConfig(stock.name), id, name: stock.name }
                  : kits.find((s) => s.id === id),
              });
            }}
            options={[
              { label: "None", value: "none" },
              ...kits.map((s) => ({ label: s.name, value: s.id })),
              ...sources.map((s) => ({
                label: s.name,
                value: `stock-${s.name}`,
              })),
              ...(section.shader &&
              !kits.some((s) => s.id === section.shader?.id) &&
              !section.shader.id.startsWith("stock-")
                ? [{ label: section.shader.name, value: section.shader.id }]
                : []),
            ]}
            value={section.shader?.id ?? "none"}
          />
          {section.shader ? (
            <PageNumber
              label="Shader opacity (%)"
              max={100}
              min={0}
              onChange={(shaderOpacity) => change({ shaderOpacity })}
              value={section.shaderOpacity ?? 40}
            />
          ) : null}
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
