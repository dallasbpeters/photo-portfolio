import { ChevronDown, Copy, Trash2 } from "lucide-react";
import { type ReactNode, useContext, useEffect, useId, useRef } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { alwaysEditable } from "../../../config/conceptEditable.js";
import { takesFocus } from "../../../config/conceptFocus.js";
import { takesHover } from "../../../config/conceptHover.js";
import { takesBox, takesIcon } from "../../../config/conceptKinds.js";
import { takesMenu } from "../../../config/conceptMenu.js";
import { hasSlots, MAX_SLOT_DEPTH } from "../../../config/conceptSlots.js";
import {
  type ConceptStyleProp,
  componentPropOptionsForKind,
  componentPropsOf,
} from "../../../config/conceptStyle.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { useRememberedOpen } from "../../hooks/useRememberedOpen";
import { iconLabel } from "../review/ConceptIcon";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { CanvasPropFields } from "./CanvasPropFields";
import { ComponentStyleClipboard } from "./ComponentStyleClipboard";
import { BoxGroup } from "./ConceptBoxFields";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
  optionsOf,
} from "./ConceptControls";
import { LayerListBoundary } from "./ConceptElementList";
import { ConceptFlexFields } from "./ConceptFlexFields";
import { ConceptBrandContext } from "./ConceptFontField";
import { ConceptGridItemFields } from "./ConceptGridItemFields";
import { ConceptMediaFields } from "./ConceptImageFields";
import { LogoGroup } from "./ConceptLogoFields";
import { MenuGroup } from "./ConceptMenuFields";
import { ConceptOptionsField } from "./ConceptOptionsField";
import { ConceptSlotFields, SlotFields } from "./ConceptSlotFields";
import { StyleLink, StylePicker } from "./ConceptStyleLink";
import { ConceptTableFields } from "./ConceptTableFields";
import { ConceptTooltipFields } from "./ConceptTooltipFields";
import { TypeGroup } from "./ConceptTypeGroup";
import { EditableContent } from "./EditableContent";
import { ElementExtras } from "./elementExtras";
import type { ElementFieldsProps } from "./elementFieldsProps";
import { useElementFocus } from "./elementFocus";
import { PanelHeaderFields } from "./PanelHeaderFields";
import { ConceptColorField } from "./ReviewConceptBrand";
import {
  CheckboxGroup,
  ElementIconGroup,
  FocusGroup,
  HoverGroup,
  ProgressGroup,
  ShadowGroup,
  TabsGroup,
  ToastGroup,
} from "./ReviewConceptCardFields";
import { ReviewConceptContentField } from "./ReviewConceptContentField";
import {
  ContentOnly,
  LookEditedElsewhere,
  StackEditedElsewhere,
  WordsEditedElsewhere,
} from "./stackPanel";

type Patch = Partial<ReviewConceptElement>;

const OPTION_KINDS = new Set(["select", "tabs", "menu"]);
const titledKinds = new Set(["card", "alert"]);
/** Kinds whose words, if any, are set elsewhere or that hold none. */
const NO_CONTENT = new Set(
  "table icon text avatar image logo navbar group".split(" ")
);
const INPUT_TYPES = optionsOf([
  ["text", "Text"],
  ["email", "Email"],
  ["search", "Search"],
  ["url", "URL"],
  ["tel", "Phone"],
  ["password", "Password"],
]);

const SUMMARY_LENGTH = 48;
const BORDER_WIDTH_FIELDS = [
  ["borderTopWidth", "Top"],
  ["borderLeftWidth", "Left"],
  ["borderRightWidth", "Right"],
  ["borderBottomWidth", "Bottom"],
] as const;

/** What a folded element says about itself: its first line of text. */
const summaryOf = (element: ReviewConceptElement): string => {
  const icon = // An icon-only button says what it is: "Close icon".
    element.iconName && !element.text.trim()
      ? `${iconLabel(element.iconName)} icon`
      : "";
  const text =
    (element.text || element.placeholder || icon).split("\n")[0] ?? "";
  return text.length > SUMMARY_LENGTH
    ? `${text.slice(0, SUMMARY_LENGTH)}…`
    : text;
};

function ContentGroup({
  canEditProp,
  element,
  onChange,
}: {
  canEditProp: (prop: ConceptStyleProp) => boolean;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const checkedId = useId();
  const supportsPlaceholder = ["input", "textarea", "select"].includes(
    element.kind
  );
  const showPlaceholder = // a field's words are its placeholder: "text"
    (canEditProp("text") || canEditProp("placeholder")) &&
    (supportsPlaceholder || element.kind === "upload");
  return (
    <ConceptGroup name="Content">
      <EditableContent
        canEditProp={canEditProp}
        element={element}
        onChange={onChange}
      />
      {showPlaceholder && element.kind !== "upload" ? (
        <ConceptField label="Placeholder" wide>
          <Input
            aria-label="Placeholder"
            onChange={(event) => onChange({ placeholder: event.target.value })}
            size="sm"
            value={element.placeholder ?? ""}
          />
        </ConceptField>
      ) : null}
      {showPlaceholder && element.kind === "upload" ? (
        <ConceptField label="File after upload (leave empty before)" wide>
          <Input
            aria-label="File after upload"
            onChange={(event) => onChange({ placeholder: event.target.value })}
            placeholder="brief.pdf"
            size="sm"
            value={element.placeholder ?? ""}
          />
        </ConceptField>
      ) : null}
      {OPTION_KINDS.has(element.kind) && canEditProp("options") ? (
        <ConceptOptionsField
          element={element}
          onChange={(options) => onChange({ options })}
        />
      ) : null}
      {element.kind === "input" && canEditProp("inputType") ? (
        <ConceptField label="Input type">
          <ConceptSelect
            label="Input type"
            onChange={(inputType) =>
              onChange({
                inputType: inputType as ReviewConceptElement["inputType"],
              })
            }
            options={INPUT_TYPES}
            value={element.inputType ?? "text"}
          />
        </ConceptField>
      ) : null}
      {element.kind === "checkbox" && canEditProp("checked") ? (
        <label className="review-concepts__check" htmlFor={checkedId}>
          <Checkbox
            checked={element.checked ?? false}
            id={checkedId}
            onChange={(event) => onChange({ checked: event.target.checked })}
          />
          <span>Checked</span>
        </label>
      ) : null}
    </ConceptGroup>
  );
}

/** What only some kinds have: a table's columns, content, a checkbox, an icon. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: each conditional is a separate component capability and prop gate
function KindGroups({
  brandDoc,
  canEditAnyProp,
  canEditProp,
  element,
  hideLook,
  hideWords,
  lookOnly,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  canEditAnyProp: (...props: ConceptStyleProp[]) => boolean;
  canEditProp: (prop: ConceptStyleProp) => boolean;
  element: ReviewConceptElement;
  /** Content mode hides the look; Design mode, the words. */
  hideLook: boolean;
  hideWords: boolean;
  lookOnly: boolean;
  onChange: (patch: Patch) => void;
}) {
  const accordionExpandedId = useId();
  return (
    <>
      {element.kind === "panel" && (
        <PanelHeaderFields
          brandDoc={brandDoc}
          canEditProp={canEditProp}
          element={element}
          onChange={onChange}
        />
      )}
      {/* A table's content is its columns and rows. */}
      {element.kind === "table" &&
      (canEditProp("tableContents") ||
        canEditProp("tableBorders") ||
        canEditProp("tableHeader")) ? (
        <ConceptTableFields
          brandDoc={brandDoc}
          element={element}
          onChange={onChange}
          showBorders={canEditProp("tableBorders")}
          showContents={canEditProp("tableContents")}
          showHeader={canEditProp("tableHeader")}
        />
      ) : null}
      {lookOnly && titledKinds.has(element.kind) && (
        <ConceptGroup name="Content">
          <ReviewConceptContentField
            element={element}
            onChange={onChange}
            showTitle={false}
          />
        </ConceptGroup>
      )}
      {/* A logo is its picture and a navbar its slots: no text of their own. */}
      {NO_CONTENT.has(element.kind) ||
      lookOnly ||
      hideWords ||
      !canEditAnyProp(
        "text",
        "headerText",
        "title",
        "body",
        "placeholder",
        "options",
        "inputType",
        "checked"
      ) ? null : (
        <ContentGroup
          canEditProp={canEditProp}
          element={element}
          onChange={onChange}
        />
      )}
      {element.kind === "icon" && canEditAnyProp("iconName", "iconSvg") ? (
        <ReviewConceptContentField element={element} onChange={onChange} />
      ) : null}
      {element.kind === "accordion" && canEditProp("accordionExpanded") ? (
        <ConceptGroup name="Behavior">
          <label
            className="review-concepts__check"
            htmlFor={accordionExpandedId}
          >
            <Checkbox
              checked={element.accordionExpanded ?? false}
              id={accordionExpandedId}
              onChange={(event) =>
                onChange({ accordionExpanded: event.target.checked })
              }
            />
            <span>Open by default</span>
          </label>
        </ConceptGroup>
      ) : null}
      {!hideLook && takesHover(element.kind) && canEditProp("hover") ? (
        <HoverGroup brandDoc={brandDoc} element={element} onChange={onChange} />
      ) : null}
      {!hideLook && takesFocus(element.kind) && canEditProp("focus") ? (
        <FocusGroup brandDoc={brandDoc} element={element} onChange={onChange} />
      ) : null}
      {(element.kind === "toast" || element.kind === "alert") &&
      canEditAnyProp("toastAction", "toastClose", "accentColor") ? (
        <ToastGroup
          brandDoc={brandDoc}
          element={element}
          onChange={onChange}
          showAccent={canEditProp("accentColor")}
          showAction={canEditProp("toastAction")}
          showClose={canEditProp("toastClose")}
        />
      ) : null}
      <ConceptMediaFields
        brandDoc={brandDoc}
        canEditProp={canEditProp}
        element={element}
        onChange={onChange}
      />
      {element.kind === "logo" && canEditAnyProp("logoUrl", "logoHeight") ? (
        <LogoGroup
          brandDoc={brandDoc}
          element={element}
          onChange={onChange}
          showHeight={canEditProp("logoHeight")}
          showLogo={canEditProp("logoUrl")}
        />
      ) : null}
      {element.kind === "progress" &&
      canEditAnyProp("progress", "barHeight", "accentColor", "showValue") ? (
        <ProgressGroup
          brandDoc={brandDoc}
          element={element}
          lookOnly={lookOnly}
          onChange={onChange}
          showAccent={canEditProp("accentColor")}
          showHeight={canEditProp("barHeight")}
          showProgress={canEditProp("progress")}
          showValue={canEditProp("showValue")}
        />
      ) : null}
      {!hideLook && takesMenu(element.kind) && canEditProp("menuLook") ? (
        <MenuGroup brandDoc={brandDoc} element={element} onChange={onChange} />
      ) : null}
      {!hideLook && element.kind === "tabs" && canEditProp("tabLook") ? (
        <TabsGroup brandDoc={brandDoc} element={element} onChange={onChange} />
      ) : null}
      {!hideLook &&
      element.kind === "checkbox" &&
      canEditAnyProp("accentColor", "checkSize") ? (
        <CheckboxGroup
          brandDoc={brandDoc}
          element={element}
          onChange={onChange}
          showAccent={canEditProp("accentColor")}
          showSize={canEditProp("checkSize")}
        />
      ) : null}
      {takesIcon(element.kind) &&
      canEditAnyProp(
        "iconName",
        "iconSvg",
        "iconEndName",
        "iconEndSvg",
        "summaryIconName",
        "summaryIconSvg",
        "iconSize",
        "iconColor"
      ) ? (
        <ElementIconGroup
          brandDoc={brandDoc}
          element={element}
          onChange={onChange}
          showColor={!hideLook && canEditProp("iconColor")}
          showEndIcon={canEditProp("iconEndName") || canEditProp("iconEndSvg")}
          showIcon={canEditProp("iconName") || canEditProp("iconSvg")}
          showSize={!hideLook && canEditProp("iconSize")}
          showSummaryIcon={
            canEditProp("summaryIconName") || canEditProp("summaryIconSvg")
          }
        />
      ) : null}
    </>
  );
}

/** What a group or a card or panel holds, and how it lays it out. */
function HolderFields({
  brandDoc,
  canEditProp,
  depth,
  element,
  showAllProps,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  canEditProp: (prop: ConceptStyleProp) => boolean;
  depth: number;
  element: ReviewConceptElement;
  showAllProps: boolean;
  onChange: (patch: Patch) => void;
}) {
  const wrap = (body: ReactNode) => (
    <LayerListBoundary
      elements={[element]}
      onChange={([next]) => onChange({ group: next.group, slots: next.slots })}
    >
      {body}
    </LayerListBoundary>
  );
  if (element.kind === "group") {
    return wrap(
      <SlotFields
        brandDoc={brandDoc}
        depth={depth}
        group
        label="Group"
        listLabel="In the group"
        onChange={(group) => onChange({ group })}
        ownerId={element.id}
        showAllProps={showAllProps}
        slot={element.group ?? { elements: [] }}
      />
    );
  }
  return hasSlots(element.kind) && depth < MAX_SLOT_DEPTH
    ? wrap(
        <ConceptSlotFields
          brandDoc={brandDoc}
          canEditProp={canEditProp}
          depth={depth}
          element={element}
          onChange={onChange}
          showAllProps={showAllProps}
        />
      )
    : null;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: the canvas element has a separate, read-only editor alongside the existing element controls
export function ReviewConceptElementFields({
  actions,
  brandDoc,
  depth = 0,
  element,
  gridColumns,
  handle,
  lookOnly = false,
  showAllProps = false,
  initiallyOpen = false,
  folded = false,
  listed = false,
  onChange,
  onDuplicate,
  onLink,
  onRemove,
  styles = [],
}: ElementFieldsProps) {
  const [open, setOpen] = useRememberedOpen(
    `concept-element:${element.id}`,
    initiallyOpen || (depth === 0 && !folded)
  );
  const bodyId = useId();
  const linkedStyle = styles.find((style) => style.id === element.styleId);
  const sizedElsewhere = useContext(StackEditedElsewhere);
  // In the page builder's Style panel instead (never a card's: its look
  // has parts of its own).
  const contentOnly = useContext(ContentOnly);
  const wordsElsewhere = useContext(WordsEditedElsewhere);
  const lookInStyle = useContext(LookEditedElsewhere);
  const lookElsewhere =
    contentOnly || (lookInStyle && depth === 0 && element.kind !== "card");
  // A linked layer: what its style lets change, and alwaysEditable.
  const allowedProps = new Set<ConceptStyleProp>(
    linkedStyle
      ? [...componentPropsOf(linkedStyle), ...alwaysEditable(element.kind)]
      : componentPropOptionsForKind(element.kind)
  );
  const extras = useContext(ElementExtras);
  const canEditProp = (prop: ConceptStyleProp) =>
    lookOnly || showAllProps || allowedProps.has(prop);
  const canEditAnyProp = (...props: ConceptStyleProp[]) =>
    props.some(canEditProp);
  // Picked in the preview: open, and if it's the one picked, scroll to it.
  const focus = useElementFocus();
  const section = useRef<HTMLElement>(null);
  const inPath = focus.path.has(element.id);
  const picked = focus.target === element.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new pick (nonce) acts
  useEffect(() => {
    if (!inPath) {
      return;
    }
    setOpen(true);
    if (picked) {
      requestAnimationFrame(() =>
        section.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    }
  }, [focus.nonce]);
  const linkStyle = element.kind !== "canvas" && onLink;
  const header = (
    <header className="review-concepts__element-main">
      <button
        aria-controls={bodyId}
        aria-expanded={open}
        className="review-concepts__element-toggle"
        onClick={() => setOpen(!open)}
        type="button"
      >
        <ChevronDown aria-hidden size={14} />
        <span>{element.kind}</span>
        {open ? null : <small>{summaryOf(element)}</small>}
      </button>
      {linkStyle && !contentOnly ? (
        <StylePicker element={element} onLink={linkStyle} styles={styles} />
      ) : null}
    </header>
  );
  const footer = (
    <footer className="review-concepts__element-footer">
      {handle}
      {actions}
      {element.kind === "canvas" || contentOnly ? null : (
        <ComponentStyleClipboard element={element} onChange={onChange} />
      )}
      {onDuplicate ? (
        <Button
          aria-label={`Duplicate ${element.kind}`}
          onClick={onDuplicate}
          size="icon-sm"
          title={`Duplicate ${element.kind}`}
          type="button"
          variant="ghost"
        >
          <Copy size={13} />
        </Button>
      ) : null}
      {onRemove ? (
        <Button
          aria-label={`Remove ${element.kind}`}
          onClick={onRemove}
          size="icon-sm"
          title={`Remove ${element.kind}`}
          type="button"
          variant="ghost"
        >
          <Trash2 size={13} />
        </Button>
      ) : null}
      {linkStyle && !contentOnly ? (
        <StyleLink element={element} onLink={linkStyle} styles={styles} />
      ) : null}
    </footer>
  );
  if (element.kind === "canvas" || element.kind === "framer") {
    return (
      <section
        aria-label={`${element.kind} component`}
        className="review-concepts__element"
        data-picked={picked || undefined}
        ref={section}
      >
        {header}
        {open ? (
          <div id={bodyId}>
            <CanvasPropFields
              brandDoc={brandDoc}
              element={element}
              onChange={onChange}
            />
            <ConceptFlexFields
              flex={element.flex}
              onChange={(flex) => onChange({ flex })}
            />
            <ConceptTooltipFields
              brandDoc={brandDoc}
              element={element}
              onChange={onChange}
            />
          </div>
        ) : null}
        {Boolean(handle || actions || onDuplicate || onRemove) && footer}
      </section>
    );
  }
  return (
    <ConceptBrandContext.Provider value={brandDoc ?? null}>
      <section
        aria-label={element.kind}
        className="review-concepts__element"
        data-picked={picked || undefined}
        ref={section}
      >
        {!lookOnly && header}
        {open &&
        element.kind === "text" &&
        !(lookOnly || wordsElsewhere) &&
        canEditProp("text") ? (
          <ReviewConceptContentField element={element} onChange={onChange} />
        ) : null}
        {open || lookOnly ? (
          <div className="review-concepts__element-body" id={bodyId}>
            {/* A component in a slot's list: the editor's own fields for it
                first (its CMS place in the page builder). A layer's own
                panel draws these itself. */}
            {listed && extras && !(lookOnly || wordsElsewhere)
              ? extras(element.id)
              : null}
            {!(lookOnly || contentOnly) &&
            element.kind !== "tooltip" &&
            canEditProp("tooltip") ? (
              <ConceptTooltipFields
                brandDoc={brandDoc}
                element={element}
                onChange={onChange}
              />
            ) : null}
            {canEditProp("flex") && !(sizedElsewhere || contentOnly) ? (
              <ConceptFlexFields
                flex={element.flex}
                onChange={(flex) => onChange({ flex })}
              />
            ) : null}
            {gridColumns && !contentOnly ? (
              <ConceptGridItemFields
                columns={gridColumns}
                onChange={(gridPlacement) => onChange({ gridPlacement })}
                placement={element.gridPlacement}
              />
            ) : null}
            <KindGroups
              brandDoc={brandDoc}
              canEditAnyProp={canEditAnyProp}
              canEditProp={canEditProp}
              element={element}
              hideLook={contentOnly}
              hideWords={wordsElsewhere}
              lookOnly={lookOnly}
              onChange={onChange}
            />
            {lookElsewhere ? null : (
              <TypeGroup
                brandDoc={brandDoc}
                canEditAnyProp={canEditAnyProp}
                canEditProp={canEditProp}
                element={element}
                onChange={onChange}
              />
            )}
            {contentOnly ? null : (
              <BoxGroup
                brandDoc={brandDoc}
                element={element}
                onChange={onChange}
                showContentAlign={canEditProp("contentAlign")}
                showFullHeight={canEditProp("fullHeight")}
                showPaddingX={!lookElsewhere && canEditProp("paddingX")}
                showPaddingY={!lookElsewhere && canEditProp("paddingY")}
                showRadius={!lookElsewhere && canEditProp("radius")}
              />
            )}
            {!lookElsewhere &&
            takesBox(element.kind) &&
            canEditProp("shadow") ? (
              <ShadowGroup
                brandDoc={brandDoc}
                element={element}
                onChange={onChange}
              />
            ) : null}
            {!lookElsewhere && canEditAnyProp("color", "background") ? (
              <ConceptGroup compact name="Color">
                {canEditProp("color") && element.kind !== "card" ? (
                  <ConceptColorField
                    ariaLabel={`${element.kind} text color`}
                    brandDoc={brandDoc}
                    label="Text"
                    onChange={(color) => onChange({ color })}
                    value={element.color}
                  />
                ) : null}
                {canEditProp("background") ? (
                  <ConceptColorField
                    allowNone
                    ariaLabel={`${element.kind} background`}
                    brandDoc={brandDoc}
                    label={element.kind === "progress" ? "Track" : "Fill"}
                    onChange={(background) => onChange({ background })}
                    value={element.background}
                  />
                ) : null}
              </ConceptGroup>
            ) : null}
            {!lookElsewhere &&
            takesBox(element.kind) &&
            canEditAnyProp(
              "borderColor",
              "borderWidth",
              ...BORDER_WIDTH_FIELDS.map(([key]) => key)
            ) ? (
              <ConceptGroup compact name="Border">
                {canEditProp("borderColor") ? (
                  <ConceptColorField
                    allowNone
                    ariaLabel={`${element.kind} border color`}
                    brandDoc={brandDoc}
                    label="Color"
                    onChange={(borderColor) => onChange({ borderColor })}
                    value={element.borderColor ?? "transparent"}
                  />
                ) : null}
                {BORDER_WIDTH_FIELDS.filter(
                  ([key]) => canEditProp(key) || canEditProp("borderWidth")
                ).map(([key, label]) => (
                  <NumberField
                    key={key}
                    label={label}
                    max={8}
                    min={0}
                    onChange={(value) => onChange({ [key]: value })}
                    value={element[key] ?? element.borderWidth ?? 1}
                  />
                ))}
              </ConceptGroup>
            ) : null}
            {/* In the kit, a holder's starting items too (ConceptStyleLook). */}
            {lookOnly &&
            !hasSlots(element.kind) &&
            element.kind !== "group" ? null : (
              <HolderFields
                brandDoc={brandDoc}
                canEditProp={canEditProp}
                depth={depth}
                element={element}
                onChange={onChange}
                showAllProps={lookOnly || showAllProps}
              />
            )}
          </div>
        ) : null}
        {!lookOnly && footer}
      </section>
    </ConceptBrandContext.Provider>
  );
}
