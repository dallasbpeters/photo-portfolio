import {
  canvasFields,
  canvasFieldValue,
  withCanvasValue,
} from "./canvasFields.js";
import type { FramerControl, FramerValue } from "./framerComponent.js";
import type { PageContentSection } from "./pageSections.js";
import {
  joinCardText,
  type ReviewConceptElement,
  splitCardText,
} from "./reviewConcept.js";
import type { SanitySource } from "./sanityCms.js";
import type { SanityComponent } from "./sanityPage.js";
import { builderValueOf, propDoc, type SanityProp } from "./sanityProps.js";
import { STAGE_CARD_FIELDS, STAGE_SLOT_KEYS } from "./stageHeader.js";

/**
 * The builder's own components in Sanity, beside the Framer ones: each card
 * (its title and body), each canvas component (its text, colors and
 * pictures), and each Stage Menu card (its words, link and picture). They
 * use the Framer component's generic shape (sanityPage.ts), so the Studio
 * needs no new schema. Cards and components inside slots are found too,
 * including those in a Stage Menu card's slots.
 */

type Source = Pick<SanitySource, "dataset" | "projectId">;
type Fields = Record<string, FramerValue>;

const SAFE_KEY = /[^a-zA-Z0-9_-]/g;

/** A prop whose Sanity key is safe in a patch path; `key` keeps the name. */
const keyed = (prop: SanityProp | null): SanityProp[] =>
  prop ? [{ ...prop, _key: prop.key.replace(SAFE_KEY, "_") }] : [];

const isRecord = (value: unknown): value is Fields =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const CARD_CONTROLS: Record<string, FramerControl> = {
  body: { title: "Body", type: "multilinestring" },
  title: { title: "Title", type: "string" },
};

const CANVAS_TYPE: Record<string, FramerControl["type"]> = {
  color: "color",
  image: "image",
  text: "string",
};

/** A card or canvas component as Sanity holds it; null for other kinds. */
export const elementDoc = (
  element: ReviewConceptElement
): SanityComponent | null => {
  if (element.kind === "card") {
    const { body, title } = splitCardText(element.text);
    return {
      _key: element.id,
      _type: "framerComponent",
      name: `Card · ${title || "Untitled"}`,
      props: [
        ...keyed(propDoc("title", CARD_CONTROLS.title, title)),
        ...keyed(propDoc("body", CARD_CONTROLS.body, body)),
      ],
    };
  }
  const component = element.canvasComponent;
  if (element.kind !== "canvas" || !component) {
    return null;
  }
  return {
    _key: element.id,
    _type: "framerComponent",
    name: element.layerName || element.text || component.name,
    props: canvasFields(component).flatMap((field) =>
      keyed(
        propDoc(
          field.id,
          { title: field.label, type: CANVAS_TYPE[field.type] ?? "string" },
          canvasFieldValue(component, field)
        )
      )
    ),
  };
};

/** A card or canvas component with Sanity's values written in. */
export const applyElementDoc = (
  element: ReviewConceptElement,
  doc: SanityComponent | undefined,
  source: Source
): ReviewConceptElement => {
  if (!doc?.props?.length) {
    return element;
  }
  const sanityText = (key: string, current: string) => {
    const prop = doc.props?.find((p) => p.key === key);
    const value = prop ? builderValueOf(prop, current, source) : undefined;
    return typeof value === "string" ? value : current;
  };
  if (element.kind === "card") {
    const card = splitCardText(element.text);
    const text = joinCardText(
      sanityText("title", card.title),
      sanityText("body", card.body)
    );
    return text === element.text ? element : { ...element, text };
  }
  let component = element.canvasComponent;
  if (element.kind !== "canvas" || !component) {
    return element;
  }
  for (const field of canvasFields(component)) {
    const now = canvasFieldValue(component, field);
    const next = sanityText(field.id, now);
    if (next !== now) {
      component = withCanvasValue(component, field.targets, next);
    }
  }
  return component === element.canvasComponent
    ? element
    : { ...element, canvasComponent: component };
};

/* ------------------------------------------------- Stage Menu sections */

/** A Stage Menu card's words, link and picture: what an editor writes. */
const STAGE_CARD_KEYS = [
  "sectionTitle",
  "sectionText",
  "sectionCtaLabel",
  "sectionCtaUrl",
  "sectionImage",
] as const;

const STAGE_CONTROLS: Record<string, FramerControl> = {
  label: { title: "Menu label", type: "string" },
  link: { title: "Menu link", type: "link" },
  ...Object.fromEntries(
    STAGE_CARD_KEYS.map((key) => [key, STAGE_CARD_FIELDS[key]])
  ),
};

/** Each card of a Stage section: the opening card, then each link's. */
const stageCards = (section: PageContentSection) => {
  const stage = section.stage ?? {};
  const links = Array.isArray(stage.links) ? stage.links : [];
  return [
    { card: stage.frontCard, key: `${section.id}-front`, label: "Opening" },
    ...links.map((card, i) => ({
      card,
      key: `${section.id}-link-${i}`,
      label: isRecord(card) && typeof card.label === "string" ? card.label : "",
    })),
  ].filter((c): c is { card: Fields; key: string; label: string } =>
    isRecord(c.card)
  );
};

/** A Stage section's cards as Sanity holds them. */
export const stageDocs = (section: PageContentSection): SanityComponent[] =>
  section.placement === "stage"
    ? stageCards(section).map(({ card, key, label }) => ({
        _key: key,
        _type: "framerComponent",
        name: `Stage card · ${label || card.sectionTitle || "Untitled"}`,
        props: Object.keys(STAGE_CONTROLS)
          .filter((k) => k in card || STAGE_CARD_KEYS.includes(k as never))
          .flatMap((k) => keyed(propDoc(k, STAGE_CONTROLS[k], card[k] ?? ""))),
      }))
    : [];

/** One Stage card with Sanity's values written in. */
const applyStageCard = (
  card: Fields,
  doc: SanityComponent | undefined,
  source: Source
): Fields => {
  const out = { ...card };
  for (const prop of doc?.props ?? []) {
    if (!(prop.key in STAGE_CONTROLS)) {
      continue;
    }
    const value = builderValueOf(prop, out[prop.key], source);
    // Sanity fills values in; a value it lacks is never taken away.
    if (value !== undefined && !(value === "" && out[prop.key] === undefined)) {
      out[prop.key] = value;
    }
  }
  return out;
};

/** A Stage section with Sanity's values written into its cards. */
export const applyStageDocs = (
  section: PageContentSection,
  docs: Map<string, SanityComponent>,
  source: Source
): PageContentSection => {
  const { stage } = section;
  if (section.placement !== "stage" || !stage) {
    return section;
  }
  const front = isRecord(stage.frontCard)
    ? applyStageCard(stage.frontCard, docs.get(`${section.id}-front`), source)
    : stage.frontCard;
  const links = Array.isArray(stage.links)
    ? stage.links.map((card, i) =>
        isRecord(card)
          ? applyStageCard(card, docs.get(`${section.id}-link-${i}`), source)
          : card
      )
    : stage.links;
  return {
    ...section,
    stage: {
      ...stage,
      ...(front === undefined ? {} : { frontCard: front }),
      ...(links === undefined ? {} : { links }),
    },
  };
};

/* ------------------------------------------- what Stage slots hold */

type Visit = (element: ReviewConceptElement) => ReviewConceptElement;

/** A slot value (CardSlotField) with each of its elements visited. */
const visitSlot = (value: FramerValue | undefined, visit: Visit) => {
  if (!(isRecord(value) && Array.isArray(value.elements))) {
    return value;
  }
  return {
    ...value,
    elements: (value.elements as unknown as ReviewConceptElement[]).map(
      visit
    ) as unknown as FramerValue[],
  };
};

/** A card's slot and its heading slot (in place of its title), visited. */
const visitCard = (card: FramerValue | undefined, visit: Visit) =>
  isRecord(card)
    ? {
        ...card,
        ...(card.sectionSlot === undefined
          ? {}
          : { sectionSlot: visitSlot(card.sectionSlot, visit) as FramerValue }),
        ...(card.sectionHeadingSlot === undefined
          ? {}
          : {
              sectionHeadingSlot: visitSlot(
                card.sectionHeadingSlot,
                visit
              ) as FramerValue,
            }),
      }
    : card;

/**
 * A Stage section with each top element in its slots visited (the menu's
 * own four, and each card's), as mapChildren does for a card's slots; the
 * visit goes deeper itself.
 */
export const mapStageElements = (
  section: PageContentSection,
  visit: Visit
): PageContentSection => {
  const { stage } = section;
  if (section.placement !== "stage" || !stage) {
    return section;
  }
  const next: Fields = { ...stage };
  for (const key of Object.keys(STAGE_SLOT_KEYS)) {
    if (stage[key] !== undefined) {
      next[key] = visitSlot(stage[key], visit) as FramerValue;
    }
  }
  if (stage.frontCard !== undefined) {
    next.frontCard = visitCard(stage.frontCard, visit) as FramerValue;
  }
  if (Array.isArray(stage.links)) {
    next.links = stage.links.map(
      (card) => visitCard(card, visit) as FramerValue
    );
  }
  return { ...section, stage: next };
};
