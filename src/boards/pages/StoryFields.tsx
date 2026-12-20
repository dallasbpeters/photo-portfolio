import { useState } from "react";
import {
  chapterCmsKey,
  type SectionCmsPart,
} from "../../../config/cmsSections.js";
import { createConceptElement } from "../../../config/conceptDefaults.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  CHAPTER_FONTS,
  CHAPTER_HEIGHT,
  CHAPTER_WIDTH,
  defaultStory,
  FORMATION_LABELS,
  MAX_CHAPTERS,
  MAX_STORY_COLORS,
  STORY_COUNT,
  STORY_FORMATIONS,
  type StoryChapter,
  type StoryData,
  type StoryEdge,
  type StoryFormation,
} from "../../../config/pageStory.js";
import type { SectionDesignId } from "../../../config/sectionDesigns.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import { SlotFields } from "../../components/admin/ConceptSlotFields";
import { WordStyleFields } from "../../components/admin/WordStyleFields";
import { ColorWell } from "../ColorWell";
import {
  CHAPTER_DESIGN_OPTIONS,
  chapterContent,
  chapterFromDesign,
} from "./chapterDesigns";
import { SectionItemFields } from "./cms/SectionItemFields";
import { SlotCmsFill } from "./cms/SlotCmsFill";
import { CmsBoundField } from "./cms/StageCardCms";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { HeadingSlotSwitch } from "./HeadingSlotSwitch";
import { PageNumber, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { PageSectionStyleFields } from "./PageSectionStyleFields";
import { DraftField } from "./PageSiteFields";
import { SectionTextField } from "./SectionTextField";
import { StoryChapterList } from "./StoryChapterList";
import { useSectionSelection } from "./sectionSelection";
import type { usePageCanvas } from "./usePageCanvas";
import { intoChapter, useWriteForPage } from "./useWriteForPage";
import { WriteForPage } from "./WriteForPage";

type Editor = ReturnType<typeof usePageCanvas>;

/** The first plain colors of the brand kit's palette, for the particles. */
const brandColors = (editor: Editor) =>
  (editor.doc?.palette ?? [])
    .map((p) => p.value)
    .filter(Boolean)
    .slice(0, MAX_STORY_COLORS);

/**
 * A Story section's fields: how many particles, their colors, the logo the
 * Logo shape draws, and each chapter's words, shape and slot.
 */
/** A chapter's own fonts: each starts as the Story's and is then its own. */
const OWN_FONT_TITLES = {
  bodyFont: "This chapter's body font",
  eyebrowFont: "This chapter's eyebrow font",
  headingFont: "This chapter's heading font",
} as const;

const CHAPTER_FONT_TITLES = {
  bodyFont: "Chapter body font",
  eyebrowFont: "Chapter eyebrow font",
  headingFont: "Chapter heading font",
} as const;

export function StoryFields({
  change,
  editor,
  section,
}: {
  change: (patch: Partial<PageContentSection>) => void;
  editor: Editor;
  section: PageContentSection;
}) {
  const story = section.story ?? defaultStory();
  // Clicked on the canvas: that chapter, first in the panel.
  const { pick } = useSectionSelection();
  const fromCanvas = pick?.id === section.id ? pick.chapterId : undefined;
  const [selected, select] = useState(fromCanvas ?? "");
  const [design, setDesign] = useState<SectionDesignId>("blank");
  const index = Math.max(
    0,
    story.chapters.findIndex((c) => c.id === selected)
  );
  const chapter = story.chapters[index];
  const set = (patch: Partial<StoryData>) =>
    change({ story: { ...story, ...patch } });
  const setChapter = (patch: Partial<StoryChapter>) =>
    set({
      chapters: story.chapters.map((c, i) =>
        i === index ? { ...c, ...patch } : c
      ),
    });
  const logos = (editor.doc?.logos ?? []).filter((l) => l.url);
  const palette = brandColors(editor);
  // A color can appear twice, so its key counts the copies before it.
  const colorRows = story.colors.map((color, i) => ({
    color,
    i,
    key: `${color}-${story.colors.slice(0, i).filter((c) => c === color).length}`,
  }));
  return (
    <>
      {/* The Story's own settings, folded when a chapter was clicked: that
          chapter is what the click was for. */}
      <PageSection open={!fromCanvas} title="Story settings">
        <DraftField
          label="Section anchor"
          onCommit={(anchor) => change({ anchor })}
          value={section.anchor}
        />
        <PageNumber
          label="Particles (desktop)"
          max={STORY_COUNT.max}
          min={STORY_COUNT.min}
          onChange={(count) => set({ count })}
          value={story.count}
        />
        {colorRows.map(({ color, i, key }) => (
          <ColorWell
            key={key}
            label={`Particle color ${i + 1}`}
            noVars
            onChange={(next) =>
              set({
                colors: next
                  ? story.colors.map((c, j) => (j === i ? next : c))
                  : story.colors.filter((_, j) => j !== i),
              })
            }
            value={color}
          />
        ))}
        <div className="page-builder__numbers">
          {story.colors.length < MAX_STORY_COLORS ? (
            <button
              className="page-builder__button"
              onClick={() =>
                set({
                  colors: [
                    ...story.colors,
                    palette[story.colors.length] ?? editor.page.concept.color,
                  ],
                })
              }
              type="button"
            >
              Add color
            </button>
          ) : null}
          {palette.length > 0 ? (
            <button
              className="page-builder__button"
              onClick={() => set({ colors: palette })}
              type="button"
            >
              Use brand colors
            </button>
          ) : null}
          {story.colors.length > 0 ? (
            <button
              className="page-builder__button"
              onClick={() => set({ colors: story.colors.slice(0, -1) })}
              type="button"
            >
              Remove last color
            </button>
          ) : null}
        </div>
        <PageSelect
          label="Logo for the Logo shape"
          onChange={(logo) => set({ logo: logo === "none" ? "" : logo })}
          options={[
            { label: "None (spell the word)", value: "none" },
            ...logos.map((l) => ({ label: l.label || l.url, value: l.url })),
          ]}
          value={story.logo || "none"}
        />
      </PageSection>
      <PageSelect
        label="New chapter design"
        onChange={(next) => setDesign(next as SectionDesignId)}
        options={CHAPTER_DESIGN_OPTIONS}
        value={design}
      />
      <StoryChapterList
        canAdd={story.chapters.length < MAX_CHAPTERS}
        chapters={story.chapters}
        label={(c) => c.heading || FORMATION_LABELS[c.formation]}
        onAdd={() => {
          // A chapter can be any section: its design's words and components.
          const made = chapterFromDesign(design, editor.doc);
          set({ chapters: [...story.chapters, made] });
          select(made.id);
        }}
        onRemove={(id) => {
          set({ chapters: story.chapters.filter((c) => c.id !== id) });
          select("");
        }}
        onReorder={(ids) =>
          set({
            chapters: ids.flatMap(
              (id) => story.chapters.find((c) => c.id === id) ?? []
            ),
          })
        }
        onSelect={select}
        selected={chapter?.id ?? ""}
      />
      {chapter ? (
        <PageSection
          title={`Chapter ${index + 1}: ${chapter.heading || FORMATION_LABELS[chapter.formation]}`}
        >
          <ChapterFields
            chapter={chapter}
            editor={editor}
            key={chapter.id}
            section={section}
            setChapter={setChapter}
          />
        </PageSection>
      ) : null}
      <PageSectionStyleFields
        brandDoc={editor.doc}
        change={change}
        fallbackColor={editor.page.concept.background}
        section={section}
      />
      <PageSection open={false} title="This Story's own fonts">
        <FramerBrandContext.Provider value={editor.doc ?? null}>
          {(["eyebrowFont", "headingFont", "bodyFont"] as const).map((key) => (
            <FramerFontField
              key={key}
              onChange={(v) => change({ [key]: cleanSectionFont(v) })}
              title={CHAPTER_FONT_TITLES[key]}
              value={section[key] ?? {}}
            />
          ))}
        </FramerBrandContext.Provider>
      </PageSection>
      <ColorWell
        label="Words color"
        onChange={(color) =>
          change({ bodyFont: { ...section.bodyFont, color } })
        }
        value={String(section.bodyFont?.color ?? editor.page.concept.color)}
      />
    </>
  );
}

function ChapterFields({
  chapter,
  editor,
  section,
  setChapter,
}: {
  chapter: StoryChapter;
  editor: Editor;
  section: PageContentSection;
  setChapter: (patch: Partial<StoryChapter>) => void;
}) {
  const writer = useWriteForPage(editor);
  // Its CMS connection, kept under the Story and the chapter together.
  const cmsKey = chapterCmsKey(section.id, chapter.id);
  const bound = (part: SectionCmsPart, label: string) => ({
    bindingKey: cmsKey,
    editor,
    label,
    part,
    section,
  });
  // The page around the chapter: the other sections, and the chapters
  // before and after it in this Story.
  const writeFor = (target: StoryChapter, design = "", note = "") => {
    const sections = editor.page.sections ?? [];
    const at = sections.findIndex((s) => s.id === section.id);
    const chapters = section.story?.chapters ?? [];
    const own = chapters.findIndex((c) => c.id === chapter.id);
    void writer.write(
      target,
      {
        after: [...chapters.slice(own + 1), ...sections.slice(at + 1)],
        before: [...sections.slice(0, at), ...chapters.slice(0, own)],
      },
      intoChapter(section.id, chapter.id),
      design,
      note
    );
  };
  return (
    <>
      <PageSelect
        label="Make it a section design"
        onChange={(next) => {
          if (!next) {
            return;
          }
          const content = chapterContent(next as SectionDesignId, editor.doc);
          setChapter(content);
          // Then the design's sample words, rewritten for this page.
          writeFor(
            { ...chapter, ...content },
            CHAPTER_DESIGN_OPTIONS.find((o) => o.value === next)?.label
          );
        }}
        options={[
          { label: "Keep as it is", value: "" },
          ...CHAPTER_DESIGN_OPTIONS,
        ]}
        value=""
      />
      <PageSelect
        label="Particle shape"
        onChange={(formation) =>
          setChapter({ formation: formation as StoryFormation })
        }
        options={STORY_FORMATIONS.map((f) => ({
          label: FORMATION_LABELS[f],
          value: f,
        }))}
        value={chapter.formation}
      />
      {chapter.formation === "word" || chapter.formation === "logo" ? (
        <DraftField
          label="Word the particles spell"
          onCommit={(word) => setChapter({ word })}
          placeholder={chapter.heading}
          value={chapter.word}
        />
      ) : null}
      <PageNumber
        label="Chapter height (% of screen)"
        max={CHAPTER_HEIGHT.max}
        min={CHAPTER_HEIGHT.min}
        onChange={(height) => setChapter({ height })}
        value={chapter.height}
      />
      <PageNumber
        label="Words width (% of page)"
        max={CHAPTER_WIDTH.max}
        min={CHAPTER_WIDTH.min}
        onChange={(width) => setChapter({ width })}
        value={chapter.width}
      />
      <ChapterEdges
        breakpoint={editor.breakpoint}
        chapter={chapter}
        setChapter={setChapter}
      />
      {/* The chapter's own CMS item, and each of its words from it. */}
      <SectionItemFields
        bindingKey={cmsKey}
        editor={editor}
        section={section}
        title="Chapter shows a CMS item"
      />
      <CmsBoundField {...bound("eyebrow", "Eyebrow")}>
        <DraftField
          label="Eyebrow"
          onCommit={(eyebrow) => setChapter({ eyebrow })}
          placeholder="A short line over the heading"
          value={chapter.eyebrow ?? ""}
        />
      </CmsBoundField>
      <CmsBoundField {...bound("heading", "Chapter heading")}>
        <DraftField
          label="Chapter heading"
          onCommit={(heading) => setChapter({ heading })}
          value={chapter.heading}
        />
      </CmsBoundField>
      <HeadingSlotSwitch
        brandDoc={editor.doc}
        onChange={(headingSlot) => setChapter({ headingSlot })}
        slot={chapter.headingSlot}
      />
      <CmsBoundField {...bound("body", "Section text")}>
        <SectionTextField
          save={(body) => setChapter({ body })}
          value={chapter.body}
        />
      </CmsBoundField>
      {chapter.body ? (
        // The body's words in two fonts, painted as on any text or card.
        <WordStyleFields
          brandDoc={editor.doc}
          element={{
            ...createConceptElement("text"),
            id: `${chapter.id}-body`,
            text: chapter.body,
            wordStyles: chapter.bodyWords,
          }}
          onChange={({ wordStyles }) => setChapter({ bodyWords: wordStyles })}
        />
      ) : null}
      <CmsBoundField {...bound("linkLabel", "Link text")}>
        <DraftField
          label="Link text"
          onCommit={(linkLabel) => setChapter({ linkLabel })}
          placeholder="Learn more"
          value={chapter.linkLabel ?? ""}
        />
      </CmsBoundField>
      <CmsBoundField {...bound("link", "Link address")}>
        <DraftField
          label="Link address"
          onCommit={(href) => setChapter({ href })}
          placeholder="#contact or https://…"
          value={chapter.href ?? ""}
        />
      </CmsBoundField>
      <PageSection open={false} title="This chapter's own fonts">
        <FramerBrandContext.Provider value={editor.doc ?? null}>
          {CHAPTER_FONTS.map((key) => (
            <FramerFontField
              key={key}
              onChange={(v) => setChapter({ [key]: cleanSectionFont(v) })}
              title={OWN_FONT_TITLES[key]}
              value={chapter[key] ?? section[key] ?? {}}
            />
          ))}
        </FramerBrandContext.Provider>
      </PageSection>
      <WriteForPage
        busy={writer.busy}
        onWrite={(note) => writeFor(chapter, "", note)}
      />
      <SlotCmsFill editor={editor} slot={chapter.slot ?? { elements: [] }} />
      <SlotFields
        brandDoc={editor.doc}
        depth={-1}
        label="Chapter slot"
        listLabel="In the chapter"
        onChange={(slot) => setChapter({ slot })}
        slot={chapter.slot ?? { elements: [] }}
      />
    </>
  );
}

const ACROSS = [
  { label: "Left", value: "start" },
  { label: "Center", value: "center" },
  { label: "Right", value: "end" },
];
const UP_DOWN = [
  { label: "Top", value: "start" },
  { label: "Middle", value: "center" },
  { label: "Bottom", value: "end" },
];
const SAME = { label: "Same as desktop", value: "" };

/**
 * Where a chapter's words sit, for the width being edited: desktop's own,
 * or tablet's or phone's, which keep desktop's until set ("Same as
 * desktop" takes one back).
 */
function ChapterEdges({
  breakpoint,
  chapter,
  setChapter,
}: {
  breakpoint: Editor["breakpoint"];
  chapter: StoryChapter;
  setChapter: (patch: Partial<StoryChapter>) => void;
}) {
  if (breakpoint === "desktop") {
    return (
      <>
        <PageSelect
          label="Words across"
          onChange={(align) => setChapter({ align: align as StoryEdge })}
          options={ACROSS}
          value={chapter.align}
        />
        <PageSelect
          label="Words up and down"
          onChange={(valign) => setChapter({ valign: valign as StoryEdge })}
          options={UP_DOWN}
          value={chapter.valign}
        />
      </>
    );
  }
  const name = breakpoint === "phone" ? "phone" : "tablet";
  const at = (
    key: "alignAt" | "valignAt",
    value: string
  ): Partial<StoryChapter> => {
    const next = { ...chapter[key] };
    if (value) {
      next[breakpoint] = value as StoryEdge;
    } else {
      delete next[breakpoint];
    }
    return { [key]: Object.keys(next).length ? next : undefined };
  };
  return (
    <>
      <PageSelect
        label={`Words across (${name})`}
        onChange={(v) => setChapter(at("alignAt", v))}
        options={[SAME, ...ACROSS]}
        value={chapter.alignAt?.[breakpoint] ?? ""}
      />
      <PageSelect
        label={`Words up and down (${name})`}
        onChange={(v) => setChapter(at("valignAt", v))}
        options={[SAME, ...UP_DOWN]}
        value={chapter.valignAt?.[breakpoint] ?? ""}
      />
    </>
  );
}
