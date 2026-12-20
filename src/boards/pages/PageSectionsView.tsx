import { type CSSProperties, type ReactNode, useContext } from "react";
import { cleanSlot } from "../../../config/conceptSlots.js";
import type { FramerComponent } from "../../../config/framerComponent.js";
import type { Breakpoint } from "../../../config/pageRoute.js";
import {
  fillCss,
  type SectionLayout,
} from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  cleanElement,
  type ReviewConceptElement,
} from "../../../config/reviewConcept.js";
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
import {
  optimizedAbsoluteSrc,
  PAGE_IMAGE_WIDTH,
} from "../../components/OptimizedImage";
import { ReviewConceptElementView } from "../../components/review/ReviewConceptElementView";
import { PageSectionShader } from "./PageSectionShader";
import { PageView } from "./pageView";
import { headingInstead, placed } from "./placedSlot";
import { SkySection } from "./SkySection";
import { StorySection } from "./StorySection";
import { fontStyle } from "./sectionFontStyle";
import { cardAtView } from "./stageCardWidth";
import "./PageSectionsView.css";

const EDGE = { bottom: "end", center: "center", top: "start" } as const;
const SIDE = { center: "center", left: "start", right: "end" } as const;

/** A section's own layout, as the CSS its stylesheet reads. */
const layoutStyle = (layout?: SectionLayout): CSSProperties | undefined =>
  layout
    ? ({
        // 0: as wide as the page, less its padding.
        "--section-max": layout.maxWidth ? `${layout.maxWidth}rem` : "none",
        ...(layout.paddingX === undefined
          ? {}
          : { paddingInline: layout.paddingX }),
        ...(layout.paddingY === undefined
          ? {}
          : { paddingBlock: layout.paddingY }),
        // The column sits in the middle; its words line up by `align`.
        "--section-side": SIDE[layout.position ?? "center"],
        alignContent: EDGE[layout.valign],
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
  headingSlot,
  section,
}: {
  heading: "h1" | "h2";
  /** The slot, drawn where the heading goes (its place "heading"). */
  headingSlot?: ReactNode;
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
        <p
          className="site-section__eyebrow"
          style={fontStyle(section.eyebrowFont)}
        >
          {section.eyebrow}
        </p>
      ) : null}
      {headingSlot ??
        (section.heading ? (
          <Heading style={fontStyle(section.headingFont, "heading")}>
            {section.heading}
          </Heading>
        ) : null)}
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
 * The Stage menu with its opening card as the builder's view draws it: the
 * builder's page is drawn shrunk, so the card can't measure its width.
 */
const frontAtView = (
  component: FramerComponent,
  view: Breakpoint | null
): FramerComponent => {
  const card = component.props.frontCard;
  if (!(view && card && typeof card === "object" && !Array.isArray(card))) {
    return component;
  }
  return {
    ...component,
    props: { ...component.props, frontCard: cardAtView(card, view) },
  };
};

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
  const view = useContext(PageView);
  const front = site
    ? ""
    : (stageCardMarkup(frontAtView(component, view))?.front ?? "");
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

/** A Sky or a Story, drawn its own way; undefined for any other section. */
function specialSection(section: PageContentSection, heading: "h1" | "h2") {
  if (section.placement === "sky") {
    return section.sky ? (
      <SkySection key={section.id} section={section} sky={section.sky} />
    ) : null;
  }
  if (section.placement === "story") {
    return (
      <StorySection heading={heading} key={section.id} section={section} />
    );
  }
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
          const special = specialSection(section, Heading);
          if (special !== undefined) {
            return special;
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
                    backgroundImage: `url("${optimizedAbsoluteSrc(encodeURI(section.image.url), PAGE_IMAGE_WIDTH)}")`,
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
                  section.eyebrowFont?.fontStylesheet,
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
              {placed(section.slot, "before", drawElement)}
              <SectionCopy
                heading={Heading}
                headingSlot={headingInstead(section, drawElement)}
                section={section}
              />
              {placed(section.slot, undefined, drawElement)}
            </Tag>
          );
        }) ?? null}
    </>
  );
}
