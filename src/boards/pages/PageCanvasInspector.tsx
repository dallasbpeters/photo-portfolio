import { Trash2 } from "lucide-react";
import { stateLabel } from "../../../config/componentStates.js";
import { takesHover } from "../../../config/conceptHover.js";
import { withStep } from "../../../config/conceptSteps.js";
import { linkStyle } from "../../../config/conceptStyle.js";
import { DEFAULT_FRAME_GRID } from "../../../config/pageFrameGrid.js";
import { layerDestination, layerSlots } from "../../../config/pageLayerMove.js";
import { workspaceGrid } from "../../../config/pageWorkspaceGrid.js";
import { VariantsEditedElsewhere } from "../../components/admin/ComponentStateFields";
import { kindLabel } from "../../components/admin/ConceptControls";
import { ConceptFlexFields } from "../../components/admin/ConceptFlexFields";
import { ConceptColorField } from "../../components/admin/ReviewConceptBrand";
import { HoverGroup } from "../../components/admin/ReviewConceptCardFields";
import { ReviewConceptElementFields } from "../../components/admin/ReviewConceptElementFields";
import { StackEditedElsewhere } from "../../components/admin/stackPanel";
import { NestedGridPlacement } from "./NestedGridPlacement";
import { PageContentFields } from "./PageContentFields";
import "../../components/admin/ReviewConceptsEditor.css";
import { layerText } from "../../../config/conceptKinds.js";
import { CanvasVariantLayerFields } from "./CanvasVariantLayerFields";
import { CmsLayerFields, CmsPageOf } from "./cms/CmsLayerFields";
import {
  PageBreakpointHeight,
  PageBreakpointLayer,
} from "./PageBreakpointFields";
import { PageCanvasPropFields } from "./PageCanvasPropFields";
import { PageEffectsFields } from "./PageEffectsFields";
import { PageNumber, PageSelect } from "./PageFields";
import { PageFrameGridFields, PageGridPlacement } from "./PageFrameGridFields";
import { PageFramerFields } from "./PageFramerFields";
import {
  insideInstance,
  PageComponentName,
  PageInstanceFields,
} from "./PageInstanceFields";
import { PageInteractionFields } from "./PageInteractionFields";
import { PageLayoutItemFields } from "./PageLayoutItemFields";
import { PageSection } from "./PageSection";
import { PageShaderFields } from "./PageShaderFields";
import { PageLinkFields, PageRouteFields } from "./PageSiteFields";
import { PageStackFields } from "./PageStackFields";
import { PageTooltipFields } from "./PageTooltipFields";
import { PageVariantFields, selectedComponent } from "./PageVariantFields";
import { useSiteComponentActions } from "./siteComponents";
import type { usePageCanvas } from "./usePageCanvas";
import "./PageInspector.css";

/**
 * Kinds drawn whole, with no words or box to set: a layer with no kit style
 * shows every type, box and fill control, but these would use none of them.
 */
const DRAWN_ONLY: ReadonlySet<string> = new Set([
  "canvas",
  "divider",
  "framer",
  "logo",
  "progress",
  "shader",
  "skeleton",
]);

const NONE = "none";
const ANIMATIONS = [
  "fade",
  "rise",
  "drop",
  "from-right",
  "from-left",
  "pop",
] as const;
function PlacementFields({
  editor,
}: {
  editor: ReturnType<typeof usePageCanvas>;
}) {
  const { element, layoutBox: box, setBox, patchElement } = editor;
  if (!element) {
    return null;
  }
  const grid =
    editor.layout.grid ??
    editor.page.grid ??
    workspaceGrid(editor.page, editor.step?.elements ?? []) ??
    DEFAULT_FRAME_GRID;
  const saveGrid = (next: typeof grid) =>
    editor.setGrid({ ...next, enabled: true });
  if (box && editor.layout.grid?.enabled) {
    return (
      <>
        <PageGridPlacement
          elements={editor.step?.elements ?? []}
          grid={grid}
          id={element.id}
          save={saveGrid}
        />
        {element.kind === "panel" && (
          <PageNumber
            label="Open panel width"
            min={1}
            onChange={(width) => setBox(element.id, { ...box, width })}
            value={box.width}
          />
        )}
      </>
    );
  }
  if (box) {
    const fields = element.fullHeight
      ? (["x", "y", "width"] as const)
      : (["x", "y", "width", "height"] as const);
    return (
      <div className="page-builder__numbers">
        {fields.map((field) => (
          <PageNumber
            key={field}
            label={field.toUpperCase()}
            min={field === "width" || field === "height" ? 1 : 0}
            onChange={(value) => setBox(element.id, { ...box, [field]: value })}
            value={box[field]}
          />
        ))}
      </div>
    );
  }
  if (!["canvas", "shader", "framer"].includes(element.kind)) {
    return null;
  }
  const canvasSize = element.canvasSize ??
    element.canvasComponent ?? { height: 240, width: 360 };
  return (
    <div className="page-builder__numbers">
      {(["width", "height"] as const).map((field) => (
        <PageNumber
          key={field}
          label={field.toUpperCase()}
          min={1}
          onChange={(value) =>
            patchElement({
              canvasSize: {
                height: canvasSize.height,
                width: canvasSize.width,
                [field]: value,
              },
            })
          }
          value={canvasSize[field]}
        />
      ))}
    </div>
  );
}

function LayerDestination({
  editor,
  id,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  id: string;
}) {
  const options = editor.all.flatMap((layer, index) => {
    const positions =
      layer.kind === "group" ? ["inside" as const] : layerSlots(layer.kind);
    const label = layerText(layer) || `${layer.kind} ${index + 1}`;
    return positions
      .filter((position) =>
        layerDestination(editor.elements, id, layer.id, position)
      )
      .map((position) => ({
        label: position === "inside" ? label : `${label} · ${position}`,
        position,
        target: layer.id,
        value: `${layer.id}/${position}`,
      }));
  });
  return options.length ? (
    <PageSelect
      label="Move to group or slot"
      onChange={(key) => {
        const dest = options.find((o) => o.value === key);
        if (dest) {
          editor.moveLayer(id, dest.target, dest.position);
        }
      }}
      options={[{ label: "Choose destination…", value: "" }, ...options]}
      value=""
    />
  ) : null;
}

function PageSettings({
  editor,
  onEditComponent,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  onEditComponent?: (id: string, variantId?: string) => void;
}) {
  const { brand, page, resolved, concept, step, doc, write } = editor;
  return (
    <>
      <PageComponentName editor={editor} onEdit={onEditComponent} />
      <PageSection title="Page">
        <PageSelect
          label="Brand kit"
          onChange={(id) =>
            write({ ...resolved, kitId: id === NONE ? null : id })
          }
          options={[
            { label: "No brand kit", value: NONE },
            ...(brand?.kits ?? []).map((k) => ({
              label: k.name,
              value: k.id,
            })),
          ]}
          value={page.kitId ?? NONE}
        />
        {editor.atBreakpoint ? (
          <PageBreakpointHeight editor={editor} />
        ) : (
          <div className="page-builder__numbers">
            <PageNumber
              label="Page width"
              max={4096}
              min={320}
              onChange={(width) => write({ ...resolved, width })}
              value={page.width}
            />
            <PageNumber
              label="Page height"
              min={200}
              onChange={(height) => write({ ...resolved, height })}
              value={page.height}
            />
          </div>
        )}
        <ConceptColorField
          allowNone
          ariaLabel="Page background"
          brandDoc={doc}
          label="Page background"
          onChange={(background) =>
            write({ ...resolved, concept: { ...concept, background } })
          }
          value={concept.background}
        />
      </PageSection>
      <PageContentFields editor={editor} />
      <PageSection open={Boolean(page.grid?.enabled)} title="Layout grid">
        <PageFrameGridFields
          grid={page.grid}
          save={(grid) => write({ ...resolved, grid })}
          workspace={workspaceGrid(page, step?.elements ?? [])}
        />
      </PageSection>
      <PageSection title="Website">
        <PageRouteFields editor={editor} />
        <CmsPageOf editor={editor} />
      </PageSection>
      <StateInteraction editor={editor} />
    </>
  );
}

function StateInteraction({
  editor,
}: {
  editor: ReturnType<typeof usePageCanvas>;
}) {
  const { resolved, concept, step, steps, all, at, write } = editor;
  if (!step || steps.length < 2) {
    return null;
  }
  const save = (next: typeof step) =>
    write({ ...resolved, concept: withStep(concept, at, next) });
  const options = all.map((el) => ({
    label: `${el.kind} · ${layerText(el) || "Untitled"}`,
    value: el.id,
  }));
  return (
    <PageSection title={`State ${at + 1} interaction`}>
      <PageSelect
        label="Click to next state"
        onChange={(id) =>
          save({ ...step, trigger: id === NONE ? undefined : id })
        }
        options={[{ label: "Use Next", value: NONE }, ...options]}
        value={step.trigger ?? NONE}
      />
      <PageSelect
        label="Animate in"
        onChange={(id) =>
          save({
            ...step,
            enter:
              id === NONE
                ? undefined
                : { animation: step.enter?.animation ?? "fade", element: id },
          })
        }
        options={[{ label: "No animation", value: NONE }, ...options]}
        value={step.enter?.element ?? NONE}
      />
      {step.enter ? (
        <PageSelect
          label="Animation"
          onChange={(animation) =>
            save({
              ...step,
              enter: {
                animation: animation as (typeof ANIMATIONS)[number],
                element: step.enter?.element ?? "",
              },
            })
          }
          options={ANIMATIONS.map((a) => ({ label: a, value: a }))}
          value={step.enter.animation}
        />
      ) : null}
    </PageSection>
  );
}

function CanvasSettings({
  editor,
  onEditComponent,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  onEditComponent?: (id: string, variantId?: string) => void;
}) {
  const { element, patchElement } = editor;
  if (element?.kind !== "canvas") {
    return null;
  }
  const owner = selectedComponent(editor);
  return (
    <>
      {element.canvasComponent && onEditComponent && !owner ? (
        <button
          className="page-builder__button"
          onClick={() => onEditComponent(element.id)}
          type="button"
        >
          Edit main component
        </button>
      ) : null}
      {element.canvasComponent ? null : (
        <PageSelect
          label="Restore canvas component"
          onChange={(id) => {
            const master = editor.canvasComponents.find((c) => c.id === id);
            if (master) {
              patchElement({
                canvasComponent: { ...master, pageFields: [] },
                text: master.name,
              });
            }
          }}
          options={[
            { label: "Choose source artwork", value: "" },
            ...editor.canvasComponents.map((c) => ({
              label: c.name,
              value: c.id,
            })),
          ]}
          value=""
        />
      )}
      {owner && owner.index !== null && element.canvasComponent ? (
        <CanvasVariantLayerFields
          component={element.canvasComponent}
          editor={editor}
          index={owner.index}
          key={element.id}
          owner={owner.component}
        />
      ) : null}
    </>
  );
}

function ElementSettings({
  editor,
  onEditComponent,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  onEditComponent?: (id: string, variantId?: string) => void;
}) {
  const { element, box, doc, removeSelected, patchElement } = editor;
  if (!element) {
    return null;
  }
  const isArtwork = ["canvas", "shader", "framer"].includes(element.kind);
  // A variant takes its component's box; the Variant section sizes that.
  const owner = selectedComponent(editor);
  const isVariant = (owner?.index ?? null) !== null;
  const variantName =
    owner && owner.index !== null
      ? stateLabel(
          owner.component.group?.elements[owner.index] ?? element,
          owner.index
        )
      : null;
  const name = layerText(element);
  return (
    <>
      <div className="page-builder__selected">
        <strong>{kindLabel(element.kind)}</strong>
        {name ? <span>{name}</span> : null}
        <button
          aria-label={box ? "Remove component" : "Remove item"}
          className="page-builder__icon-button"
          onClick={removeSelected}
          title="Delete (Backspace)"
          type="button"
        >
          <Trash2 size={14} />
        </button>
      </div>
      {variantName ? (
        <p className="page-builder__editing-variant" role="status">
          Editing the <strong>{variantName}</strong> variant. Changes here apply
          only while it shows.
        </p>
      ) : null}
      <PageVariantFields editor={editor} onEdit={onEditComponent} />
      <CanvasSettings editor={editor} onEditComponent={onEditComponent} />
      <PageCanvasPropFields
        element={element}
        onChange={patchElement}
        showTextLayout={!isVariant}
      />
      <PageFramerFields editor={editor} key={element.id} />
      <PageShaderFields editor={editor} />
      <PageInstanceFields editor={editor} />
      <PageBreakpointLayer editor={editor} />
      {isVariant ? (
        <PageSection title="Variant layout">
          <PageLayoutItemFields
            element={element}
            onChange={(layoutItem) => patchElement({ layoutItem })}
          />
        </PageSection>
      ) : (
        <PageSection title="Position and size">
          <PlacementFields editor={editor} />
          <NestedGridPlacement
            element={element}
            layers={editor.all}
            save={(gridPlacement) => patchElement({ gridPlacement })}
          />
          {editor.layoutBox ? null : (
            <PageLayoutItemFields
              element={element}
              onChange={(layoutItem) => patchElement({ layoutItem })}
            />
          )}
        </PageSection>
      )}
      <PageStackFields element={element} onChange={patchElement} />
      {/* What it is and how it looks, then how it behaves, as Framer orders it. */}
      {isArtwork ? (
        <PageSection title="Layout and tooltip">
          <ConceptFlexFields
            flex={element.flex}
            onChange={(flex) => patchElement({ flex })}
          />
          <PageTooltipFields
            doc={doc}
            element={element}
            onChange={patchElement}
          />
        </PageSection>
      ) : (
        <ReviewConceptElementFields
          brandDoc={doc}
          element={element}
          initiallyOpen
          key={element.id}
          onChange={patchElement}
          onLink={(style) =>
            patchElement(
              {
                ...linkStyle(element, style),
                overrides: [],
                styleId: style?.id,
              },
              true
            )
          }
          // A layer that follows no kit style is styled right here: type,
          // fill, border, corners. A linked one shows what its style allows,
          // except a layout group, which is a box like any other: it always
          // has fill, corners, shadow and border, kept as its own overrides.
          showAllProps={
            isVariant ||
            element.kind === "group" ||
            !(element.styleId || DRAWN_ONLY.has(element.kind))
          }
          styles={doc?.componentStyles.filter(
            (style) => style.kind === element.kind
          )}
        />
      )}
      {/* A layer with no kit style has Hover among its own fields. */}
      {takesHover(element.kind) && element.styleId ? (
        <PageSection title="Hover">
          <HoverGroup
            brandDoc={doc}
            element={element}
            onChange={patchElement}
          />
        </PageSection>
      ) : null}
      <PageEffectsFields
        element={element}
        onChange={(effects) => patchElement({ effects })}
      />
      <PageLinkFields editor={editor} id={element.id} />
      <CmsLayerFields editor={editor} />
      <PageInteractionFields editor={editor} />
      <PageSection
        open={
          element.kind === "group" ||
          editor.canGroup ||
          Boolean(editor.moveIntoGroup)
        }
        title="Arrange"
      >
        <LayerDestination editor={editor} id={element.id} />
        {element.kind === "group" && (
          <button
            className="page-builder__button"
            onClick={editor.ungroupSelected}
            type="button"
          >
            Ungroup
          </button>
        )}
        {editor.canGroup ? (
          <button
            className="page-builder__button"
            onClick={editor.groupSelected}
            type="button"
          >
            Wrap in layout group
          </button>
        ) : null}
        {editor.moveIntoGroup ? (
          <button
            className="page-builder__button"
            onClick={editor.moveIntoGroup}
            type="button"
          >
            Move into group above
          </button>
        ) : null}
      </PageSection>
    </>
  );
}

export function PageCanvasInspector({
  editor,
  onEditComponent,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  /** Opens a component's variants; absent while they are open. */
  onEditComponent?: (id: string, variantId?: string) => void;
}) {
  // A layer inside an instance is the component's: only its overrides edit.
  const inInstance = insideInstance(editor, useSiteComponentActions(editor));
  return (
    <aside aria-label="Properties" className="page-builder__inspector">
      <VariantsEditedElsewhere.Provider value>
        <StackEditedElsewhere.Provider value>
          {editor.selection.length > 1 ? (
            <p className="page-builder__hint" role="status">
              {editor.selection.length} layers selected. Dragging, arrow keys,
              ⌘D and Delete act on all of them; the fields below edit the first.
            </p>
          ) : null}
          {editor.element && inInstance ? (
            <PageInstanceFields editor={editor} />
          ) : null}
          {editor.element && !inInstance ? (
            <ElementSettings
              editor={editor}
              onEditComponent={onEditComponent}
            />
          ) : null}
          {editor.element ? null : (
            // The page's sections hold slots whose components the Layers
            // panel doesn't list: a group there lists its own contents.
            <StackEditedElsewhere.Provider value={false}>
              <PageSettings editor={editor} onEditComponent={onEditComponent} />
            </StackEditedElsewhere.Provider>
          )}
        </StackEditedElsewhere.Provider>
      </VariantsEditedElsewhere.Provider>
    </aside>
  );
}
