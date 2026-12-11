import { type CSSProperties, useContext, useEffect, useRef } from "react";
import type { Breakpoint } from "../../../config/pageRoute.js";
import { fillCss } from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { CHAPTER_FONTS, type StoryChapter } from "../../../config/pageStory.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { fontSheet } from "../../../config/sectionFont.js";
import {
  optimizedAbsoluteSrc,
  PAGE_IMAGE_WIDTH,
} from "../../components/OptimizedImage";
import { ConceptWords } from "../../components/review/ConceptWords";
import { ReviewConceptElementView } from "../../components/review/ReviewConceptElementView";
import { runStory } from "../../sites/storyRuntime";
import { PageSectionShader } from "./PageSectionShader";
import { PageView, valueAtView } from "./pageView";
import { headingInstead, placed } from "./placedSlot";
import { fontStyle } from "./sectionFontStyle";
import "./StorySection.css";

/**
 * A Story's heading or body font, without its alignment: each chapter sets
 * its own (Align), which a font set for every section must not override.
 */
/** A chapter's font: its own settings over the Story's. */
const own = (
  section: PageContentSection,
  chapter: StoryChapter,
  key: (typeof CHAPTER_FONTS)[number]
) =>
  chapter[key] || section[key]
    ? { ...section[key], ...chapter[key] }
    : undefined;

const chapterFont = (
  value: Parameters<typeof fontStyle>[0],
  fit: Parameters<typeof fontStyle>[1]
) => {
  const style = fontStyle(value, fit);
  if (!style) {
    return;
  }
  const { textAlign: _, ...rest } = style;
  return rest;
};

const drawElement = (element: ReviewConceptElement) => (
  <ReviewConceptElementView element={element} key={element.id} />
);

/**
 * A Story section (config/pageStory.ts): the particle field pinned behind,
 * a screen per chapter scrolling over it. The published page starts the
 * same field from its own script (siteDocument.ts); here it starts itself.
 */
/**
 * Where a chapter's words sit: desktop's, and tablet's and phone's where they
 * differ (StorySection.css applies them by the width). In the builder, the
 * view shown's own, since the builder's page is drawn shrunk.
 */
const chapterEdges = (chapter: StoryChapter, view: Breakpoint | null) =>
  view
    ? {
        "data-align": valueAtView(chapter.align, chapter.alignAt, view),
        "data-valign": valueAtView(chapter.valign, chapter.valignAt, view),
      }
    : {
        "data-align": chapter.align,
        "data-align-phone": chapter.alignAt?.phone,
        "data-align-tablet": chapter.alignAt?.tablet,
        "data-valign": chapter.valign,
        "data-valign-phone": chapter.valignAt?.phone,
        "data-valign-tablet": chapter.valignAt?.tablet,
      };

export function StorySection({
  heading: Heading,
  section,
}: {
  heading: "h1" | "h2";
  section: PageContentSection;
}) {
  const ref = useRef<HTMLElement>(null);
  const view = useContext(PageView);
  const { story } = section;
  const config = JSON.stringify({
    colors: story?.colors ?? [],
    count: story?.count,
    formations: story?.chapters.map((c) => c.formation) ?? [],
    logo: story?.logo ?? "",
    words: story?.chapters.map((c) => c.word || c.heading) ?? [],
  });
  useEffect(() => {
    const el = ref.current;
    // Started again when what it draws changes. The config is always a
    // non-empty JSON string, so this check only ties the effect to it.
    return el && config ? runStory(el) : undefined;
  }, [config]);
  if (!story) {
    return null;
  }
  return (
    <section
      className="site-section site-story"
      data-story={config}
      id={section.anchor}
      ref={ref}
      style={
        {
          "--story-chapters": story.chapters.length,
          ...(section.fill ? { background: fillCss(section.fill) } : {}),
          color: section.bodyFont?.color as string | undefined,
        } as CSSProperties
      }
    >
      {[
        ...new Set([
          section.headingFont?.fontStylesheet,
          section.bodyFont?.fontStylesheet,
          section.eyebrowFont?.fontStylesheet,
          ...story.chapters.flatMap((c) =>
            CHAPTER_FONTS.map((key) => c[key]?.fontStylesheet)
          ),
          // The faces painted on chapters' words, so a published page has them.
          ...story.chapters.flatMap((c) =>
            (c.bodyWords ?? []).map((w) => fontSheet(w.face?.fontRef ?? null))
          ),
        ]),
      ]
        .filter((href): href is string => typeof href === "string")
        .map((href) => (
          <link href={href} key={href} rel="stylesheet" />
        ))}
      <div aria-hidden="true" className="site-story__stage">
        {/* The section's background picture and shader stay pinned with the
            particles, behind them, as the chapters scroll past. */}
        {section.image ? (
          <div
            className="site-section__image"
            style={{
              backgroundImage: `url("${optimizedAbsoluteSrc(encodeURI(section.image.url), PAGE_IMAGE_WIDTH)}")`,
              backgroundPosition: section.image.position,
              backgroundSize: section.image.fit,
              opacity: section.image.opacity / 100,
            }}
          />
        ) : null}
        {section.shader ? (
          <PageSectionShader
            opacity={(section.shaderOpacity ?? 40) / 100}
            shader={section.shader}
          />
        ) : null}
        <canvas className="site-story__canvas" />
      </div>
      <div className="site-story__chapters">
        {story.chapters.map((chapter) => (
          <article
            className="site-story__chapter"
            data-chapter-id={chapter.id}
            {...chapterEdges(chapter, view)}
            key={chapter.id}
            style={
              {
                "--chapter-height": chapter.height / 100,
                "--chapter-width": `${chapter.width}%`,
              } as CSSProperties
            }
          >
            {placed(chapter.slot, "before", drawElement)}
            <div
              className="site-story__copy"
              // The eyebrow and link in the body's face, as on any section.
              style={{
                fontFamily: fontStyle(own(section, chapter, "bodyFont"))
                  ?.fontFamily,
              }}
            >
              {chapter.eyebrow ? (
                <p
                  className="site-section__eyebrow"
                  style={chapterFont(
                    own(section, chapter, "eyebrowFont"),
                    "body"
                  )}
                >
                  {chapter.eyebrow}
                </p>
              ) : null}
              {headingInstead(chapter, drawElement) ??
                (chapter.heading ? (
                  <Heading
                    style={chapterFont(
                      own(section, chapter, "headingFont"),
                      "heading"
                    )}
                  >
                    {chapter.heading}
                  </Heading>
                ) : null)}
              {chapter.body ? (
                <p
                  style={chapterFont(own(section, chapter, "bodyFont"), "body")}
                >
                  {chapter.bodyWords?.length ? (
                    <ConceptWords
                      styles={chapter.bodyWords}
                      text={chapter.body}
                    />
                  ) : (
                    chapter.body
                  )}
                </p>
              ) : null}
              {chapter.href && chapter.linkLabel ? (
                <a className="site-story__link" href={chapter.href}>
                  {chapter.linkLabel}
                </a>
              ) : null}
            </div>
            {placed(chapter.slot, undefined, drawElement)}
          </article>
        ))}
      </div>
    </section>
  );
}
