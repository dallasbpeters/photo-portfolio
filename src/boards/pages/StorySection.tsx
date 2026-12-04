import { type CSSProperties, useEffect, useRef } from "react";
import { fillCss } from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Slot } from "../../components/review/ConceptSlotsView";
import { ReviewConceptElementView } from "../../components/review/ReviewConceptElementView";
import { runStory } from "../../sites/storyRuntime";
import { fontStyle } from "./sectionFontStyle";
import "./StorySection.css";

const TEXT_ALIGN = { center: "center", end: "right", start: "left" } as const;

const drawElement = (element: ReviewConceptElement) => (
  <ReviewConceptElementView element={element} key={element.id} />
);

/**
 * A Story section (config/pageStory.ts): the particle field pinned behind,
 * a screen per chapter scrolling over it. The published page starts the
 * same field from its own script (siteDocument.ts); here it starts itself.
 */
export function StorySection({
  heading: Heading,
  section,
}: {
  heading: "h1" | "h2";
  section: PageContentSection;
}) {
  const ref = useRef<HTMLElement>(null);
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
        ]),
      ]
        .filter((href): href is string => typeof href === "string")
        .map((href) => (
          <link href={href} key={href} rel="stylesheet" />
        ))}
      <div aria-hidden="true" className="site-story__stage">
        <canvas className="site-story__canvas" />
      </div>
      <div className="site-story__chapters">
        {story.chapters.map((chapter) => (
          <article
            className="site-story__chapter"
            key={chapter.id}
            style={
              {
                "--chapter-height": chapter.height / 100,
                "--chapter-width": `${chapter.width}%`,
                alignContent: chapter.valign,
                justifyItems: chapter.align,
                textAlign: TEXT_ALIGN[chapter.align],
              } as CSSProperties
            }
          >
            <div className="site-story__copy">
              {chapter.heading ? (
                <Heading style={fontStyle(section.headingFont, "heading")}>
                  {chapter.heading}
                </Heading>
              ) : null}
              {chapter.body ? (
                <p style={fontStyle(section.bodyFont, "body")}>
                  {chapter.body}
                </p>
              ) : null}
              {chapter.slot?.elements.length ? (
                <div className="site-section__slot">
                  <Slot draw={drawElement} name="body" slot={chapter.slot} />
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
