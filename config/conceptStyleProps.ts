import { CARD_STYLE_KEYS, IMAGE_STYLE_KEYS } from "./conceptKinds.ts";
import type { ConceptStyleProp } from "./conceptStyle.ts";
import { PANEL_HEADER_STYLE_KEYS } from "./conceptStyleKeys.ts";
import { VIDEO_STYLE_KEYS } from "./conceptVideo.ts";
import type { ReviewConceptElementKind } from "./reviewConcept.ts";

/** Only content or behaviour that makes sense to vary per instance. */
const ICON_PROPS: readonly ConceptStyleProp[] = [
  "iconName",
  "iconEndName",
  "iconSize",
  "iconColor",
];
const BUTTON_PROPS: readonly ConceptStyleProp[] = [
  "text",
  "wordStyles",
  ...ICON_PROPS,
];
export const KIND_COMPONENT_PROPS: Record<
  ReviewConceptElementKind,
  readonly ConceptStyleProp[]
> = {
  accordion: [
    "text",
    "accordionExpanded",
    "iconName",
    "iconSize",
    "iconColor",
    "summaryIconName",
  ],
  alert: ["text", "toastAction", "toastClose", ...ICON_PROPS],
  avatar: ["avatarUrl", "avatarInitials"],
  badge: BUTTON_PROPS,
  button: BUTTON_PROPS,
  buttonGroup: ["selected"],
  canvas: [],
  card: [
    "title",
    "body",
    "text",
    "wordStyles",
    ...CARD_STYLE_KEYS,
    "fullHeight",
    "contentAlign",
    "dividers",
    "iconName",
    "iconSize",
    "iconColor",
  ],
  checkbox: ["text", "checked", "accentColor", "checkSize"],
  dialog: ["text"],
  divider: [],
  framer: [],
  group: [],
  icon: ["iconName", "iconSize", "iconColor"],
  image: [...IMAGE_STYLE_KEYS],
  input: ["text"],
  label: ["text", "wordStyles"],
  link: ["text", "wordStyles"],
  logo: ["logoUrl", "logoHeight"],
  menu: ["text", "menuLook", "options"],
  navbar: [],
  orderedList: ["text"],
  panel: [
    "headerText",
    ...PANEL_HEADER_STYLE_KEYS,
    "direction",
    "panelToggleSide",
  ],
  progress: [
    "text",
    "barHeight",
    "accentColor",
    "showValue",
    "progress",
    "progressCount",
  ],
  select: ["text"],
  shader: [],
  skeleton: ["text"],
  table: ["tableBorders", "tableHeader", "tableContents"],
  tabs: ["text", "tabLook", "options"],
  tag: BUTTON_PROPS,
  text: ["text", "wordStyles"],
  textarea: ["text"],
  toast: ["text", "toastAction", "toastClose"],
  tooltip: ["text"],
  upload: ["text"],
  video: [...VIDEO_STYLE_KEYS],
};
