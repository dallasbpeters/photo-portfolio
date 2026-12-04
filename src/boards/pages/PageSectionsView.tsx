import { type CSSProperties, type ReactNode, useContext } from "react";
import { cleanSlot } from "../../../config/conceptSlots.js";
import {
  fillCss,
  type SectionLayout,
} from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  cleanElement,
  type ReviewConceptElement,
} from "../../../config/reviewConcept.js";
import type { SectionFont } from "../../../config/sectionFont.js";
import {
  STAGE_BAR_HEIGHT,
  STAGE_PLACEMENT,
  STAGE_SLOT_KEYS,
  stageComponentOf,
} from "../../../config/stageHeader.js";
import { Slot } from "../../components/review/ConceptSlotsView";
import { FramerFrame } from "../../components/review/FramerFrame";
import { SiteMarkupContext } from "../../components/review/siteStates";
import { stageCardMarkup } from "../../components/review/stageCardMarkup";
import { StageMenu } from "../../vendor/stageMenu/index.js";
import "../../components/review/stageCard.css";
import { ReviewConceptElementView } from "../../components/review/ReviewConceptElementView";
import { PageSectionShader } from "./PageSectionShader";
import { StorySection } from "./StorySection";
import "./PageSectionsView.css";

/** The most of the section's width (cqi) a heading or body size may take. */
const FIT_CQI = { body: 6, heading: 14 } as const;

/**
 * A section font as CSS. With `fit`, a set size is a desktop size: on a
 * narrower page it shrinks to fit the section, so words never break apart.
 */
export function fontStyle(value?: SectionFont, fit?: keyof typeof FIT_CQI) {
  if (!value) {
    return;
  }
  const { variant: _, fontStylesheet: __, ...style } = value;
  const size = style.fontSize;
  if (fit && size !== undefined && size !== null && size !== "") {
    const set = typeof size === "number" ? `${size}px` : String(size);
    return {
      ...style,
      fontSize: `min(${set}, ${FIT_CQI[fit]}cqi)`,
    } as CSSProperties;
  }
  return style as CSSProperties;
}

const EDGE = { bottom: "end", center: "center", top: "start" } as const;
const SIDE = { center: "center", left: "start", right: "end" } as const;

/** A section's own layout, as the CSS its stylesheet reads. */
const layoutStyle = (layout?: SectionLayout): CSSProperties | undefined =>
  layout
    ? ({
        "--section-max": `${layout.maxWidth}rem`,
        alignContent: EDGE[layout.valign],
        justifyItems: SIDE[layout.align],
        minHeight: layout.minHeight ? `${layout.minHeight}vh` : 0,
        textAlign: layout.align,
        // A fixed height: the words scroll inside when they run longer.
        ...(layout.height
          ? { height: `${layout.height}vh`, minHeight: 0, overflowY: "auto" }
          : {}),
      } as CSSProperties)
    : undefined;

/** A component in a section's slot, drawn as it is on the page. */
const drawElement = (element: ReviewConceptElement) => (
  <ReviewConceptElementView element={element} key={element.id} />
);

/** The Stage Menu's slots, as the components themselves (the canvas). */
function stageSlots(stage: Record<string, unknown>) {
  const slots: Record<string, ReactNode> = {};
  for (const [key, where] of Object.entries(STAGE_SLOT_KEYS)) {
    const raw = stage[key];
    if (!raw || typeof raw !== "object") {
      continue;
    }
    const slot = cleanSlot(raw, -1, cleanElement);
    if (slot.elements.length > 0) {
      slots[where] = <Slot draw={drawElement} name="body" slot={slot} />;
    }
  }
  return slots;
}

/** A section's words: eyebrow, heading, body and link, in its own fonts. */
function SectionCopy({
  heading: Heading,
  section,
}: {
  heading: "h1" | "h2";
  section: PageContentSection;
}) {
  return (
    <div
      className="site-section__copy"
      style={{
        color: section.bodyFont?.color as string | undefined,
        fontFamily: fontStyle(section.bodyFont)?.fontFamily,
      }}
    >
      {section.eyebrow ? (
        <p className="site-section__eyebrow">{section.eyebrow}</p>
      ) : null}
      {section.heading ? (
        <Heading style={fontStyle(section.headingFont, "heading")}>
          {section.heading}
        </Heading>
      ) : null}
      {section.body ? (
        <p
          className="site-section__body"
          style={fontStyle(section.bodyFont, "body")}
        >
          {section.body}
        </p>
      ) : null}
      {section.href && section.linkLabel ? (
        <a href={section.href}>{section.linkLabel}</a>
      ) : null}
    </div>
  );
}

/**
 * The Stage header: on the canvas its bar, running; where the page plays
 * (and in the published markup) the whole menu, over the page.
 */
function StageHeader({
  section,
  width,
}: {
  section: PageContentSection;
  width: number;
}) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const component = stageComponentOf(section.stage ?? {}, origin);
  // On the canvas only the bar runs, in its own frame: the opening card is
  // drawn here, on the page under it. Where the page plays, the menu draws it.
  const site = useContext(SiteMarkupContext);
  const front = site ? "" : (stageCardMarkup(component)?.front ?? "");
  return (
    <>
      {front ? (
        <div
          className="site-stage-front"
          // Card markup is escaped as it is built (stageCardMarkup).
          // biome-ignore lint/security/noDangerouslySetInnerHtml: built from escaped values
          dangerouslySetInnerHTML={{ __html: front }}
        />
      ) : null}
      <div className="site-stage" data-site-stage={section.id}>
        {site ? (
          // The published page: the mount its own copy of the menu runs in.
          <FramerFrame
            component={component}
            height={STAGE_BAR_HEIGHT}
            layerId={`stage-${section.id}`}
            width={width}
          />
        ) : (
          // The canvas: the app's own menu, drawn still (its bar).
          <StageMenu
            {...(section.stage ?? {})}
            isStatic
            slots={stageSlots(section.stage ?? {})}
          />
        )}
      </div>
    </>
  );
}

export function PageSectionsView({
  sections,
  hero = false,
  width = 1200,
}: {
  sections?: PageContentSection[];
  hero?: boolean;
  /** The page's width, for the Stage header's bar. */
  width?: number;
}) {
  const stage = hero
    ? sections?.find((s) => s.placement === STAGE_PLACEMENT)
    : undefined;
  return (
    <>
      {stage ? <StageHeader section={stage} width={width} /> : null}
      {sections
        ?.filter((s) => s.placement !== STAGE_PLACEMENT)
        .filter((s) => (s.placement === "hero") === hero)
        .map((section) => {
          const Heading = hero ? "h1" : "h2";
          if (section.placement === "story") {
            return (
              <StorySection
                heading={Heading}
                key={section.id}
                section={section}
              />
            );
          }
          const Tag = section.placement === "footer" ? "footer" : "section";
          return (
            <Tag
              className={`site-section site-section--${section.placement}`}
              data-align={section.layout?.align}
              data-heading-size={section.layout?.headingSize}
              data-laid-out={section.layout ? "" : undefined}
              data-padding={section.layout?.padding}
              id={section.anchor}
              key={section.id}
              style={{
                ...layoutStyle(section.layout),
                ...(section.fill ? { background: fillCss(section.fill) } : {}),
              }}
            >
              {section.image ? (
                <div
                  aria-hidden="true"
                  className="site-section__image"
                  style={{
                    backgroundImage: `url("${encodeURI(section.image.url)}")`,
                    backgroundPosition: section.image.position,
                    backgroundSize: section.image.fit,
                    opacity: section.image.opacity / 100,
                  }}
                />
              ) : null}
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
              {section.shader ? (
                <PageSectionShader
                  opacity={(section.shaderOpacity ?? 40) / 100}
                  shader={section.shader}
                />
              ) : null}
              <SectionCopy heading={Heading} section={section} />
              {section.slot?.elements.length ? (
                <div className="site-section__slot">
                  <Slot draw={drawElement} name="body" slot={section.slot} />
                </div>
              ) : null}
            </Tag>
          );
        }) ?? null}
    </>
  );
}
