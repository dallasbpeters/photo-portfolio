import {
  memo,
  type RefObject,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PageLayersContext } from "../../components/review/pageLayers";
import { CanvasTriggerContext } from "../../components/review/siteStates";
import { EASING_CSS } from "../../config/componentMotion";
import type { BoardItem } from "../../types";
import { LayerBody } from "../creative/ArtboardLayers";
import { innerSize, layerBoxCss } from "../creative/layerBox";
import { opacityCss, opacityOf, withOpacity } from "../creative/layerOpacity";
import { layerBoxStyle } from "../creative/layerShadow";
import { rotateCss, rotationOf } from "../creative/rotate";
import { measureText, textFitOf } from "../creative/textFit";
import { textFontReady } from "../creative/textFontReady";
import { startCanvasVariants } from "./canvasVariantPlayer";
import {
  ensureMotionCss,
  instanceMotion,
  poseCss,
  runInstanceMotion,
} from "./instanceMotion";
import {
  type BrandComponent,
  expandInstance,
  innerId,
  instanceOf,
  reflows,
  scaleOf,
  type TextSize,
} from "./model";
import { useComponentDefs } from "./store";
import "../creative/CreativeEditor.css";
import "../itemBodies.css";
import "./InstanceView.css";

/**
 * A placed component, drawn from its definition: its layers, with the
 * instance's property values, scaled into the instance's box. Nothing inside
 * is interactive; the instance is moved, sized and set as one item.
 *
 * `textRef` registers each inner text layer under its inner id, so exports
 * (which measure text from the page) can find it.
 */
export const InstanceView = memo(function InstanceBody({
  item,
  textRef,
}: {
  item: BoardItem;
  textRef?: (id: string, el: HTMLElement | null) => void;
}) {
  const lookup = useComponentDefs();
  const instance = instanceOf(item);
  const component = instance ? lookup(instance.component) : null;
  if (!component) {
    return <div className="instance instance--missing">Component</div>;
  }
  return <InstanceLayers component={component} item={item} textRef={textRef} />;
});

/**
 * An instance drawn from a definition handed in, not looked up: the brand
 * kit's list draws a component as it is being changed, before it is saved
 * (and so before the page's store knows the change).
 */
export function InstanceLayers({
  component,
  item,
  textRef,
}: {
  component: BrandComponent;
  item: BoardItem;
  textRef?: (id: string, el: HTMLElement | null) => void;
}) {
  // Worked out once per change, not per render: every inner text layer
  // re-measures itself whenever its style object is new, and a board of
  // thirty instances re-rendering while zooming made that a lot of layout.
  const [measured, setMeasured] = useState<Record<string, TextSize>>({});
  const layers = useMemo(
    () => expandInstance(item, component, measured),
    [component, item, measured]
  );
  const fields = useRef(new Map<string, HTMLElement>());
  const stacked = component.layers.some((l) => l.config?.stack);
  const flow = !stacked && reflows(item, component);
  useMeasuredText(stacked || flow, layers, fields, setMeasured, flow);
  // Its transition between states, if it has one (instanceMotion.ts).
  const editing = useContext(PageLayersContext)?.editing;
  const motion = useMemo(
    () => (editing ? null : instanceMotion(component, item)),
    [editing, component, item]
  );
  const pageTriggers = useContext(CanvasTriggerContext);
  const states = component.placement.motion;
  const rules = editing ? undefined : states?.interactions;
  const wired = Boolean(rules?.length);

  const program =
    wired && states
      ? JSON.stringify({
          initial: states.states[0].id,
          interactions: rules?.map((rule) => ({
            ...rule,
            curve:
              EASING_CSS[
                rule.easing ?? states.transitions[0]?.easing ?? "easeInOut"
              ],
            delay: rule.delay ?? states.transitions[0]?.delay ?? 0,
            duration: rule.duration ?? states.transitions[0]?.duration ?? 0,
          })),
        })
      : undefined;
  const lids = useMemo(
    () =>
      new Map(component.layers.map((l) => [innerId(item.id, l.lid), l.lid])),
    [component, item.id]
  );
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = host.current;
    if (program && el) {
      ensureMotionCss(el.ownerDocument);
      return startCanvasVariants(el);
    }
    if (motion && el) {
      ensureMotionCss(el.ownerDocument);
      runInstanceMotion(el.parentElement ?? el, window);
    }
  }, [motion, program]);
  return (
    <div
      className="instance"
      data-motion={wired ? "variants" : motion?.host["data-motion"]}
      data-motion-variants={program}
      ref={host}
      style={motion?.host.style}
    >
      {rules?.some((rule) => !rule.source) ? (
        <button
          aria-label={component.name}
          className="instance__action"
          data-motion-source=""
          hidden
          type="button"
        />
      ) : null}
      {layers.map((layer) => {
        const lid = lids.get(layer.id);
        if (!lid) {
          return null;
        }
        const poses =
          wired && states
            ? layerPoses(layer, lid, states, scaleOf(item, component))
            : undefined;
        const moves = wired ? undefined : motion?.layer(layer);
        return (
          <div
            className="instance__layer"
            data-canvas-layer={lid}
            data-motion-poses={JSON.stringify(poses)}
            data-moves={moves ? "" : undefined}
            inert={!wired && opacityOf(layer) === 0}
            key={layer.id}
            style={{
              height: layer.height,
              left: layer.x - item.x,
              opacity: opacityCss(layer),
              ...layerBoxStyle(layer),
              ...layerBoxCss(layer),
              top: layer.y - item.y,
              transform: rotateCss(rotationOf(layer)),
              width: layer.width,
              ...moves,
            }}
          >
            {pageTriggers.some((t) => !t.elementId && t.source === lid) ? (
              <button
                aria-label={layer.body || layer.kind}
                className="instance__action"
                data-variant-source={lid}
                type="button"
              />
            ) : null}
            {rules?.some((r) => r.source === lid) ? (
              <button
                aria-label={layer.body || `${layer.kind} · ${lid}`}
                className="instance__action"
                data-motion-source={lid}
                hidden
                type="button"
              />
            ) : null}
            <LayerBody
              editing={false}
              item={
                wired && layer.kind === "drawing"
                  ? { ...layer, ...withOpacity(layer, 1) }
                  : { ...layer, ...innerSize(layer, layer.width, layer.height) }
              }
              onDone={noop}
              onTextChange={noop}
              textRef={(el) => {
                if (el) {
                  fields.current.set(layer.id, el);
                } else {
                  fields.current.delete(layer.id);
                }
                textRef?.(layer.id, el);
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

function layerPoses(
  layer: BoardItem,
  lid: string,
  motion: NonNullable<BrandComponent["placement"]["motion"]>,
  scale: ReturnType<typeof scaleOf>
) {
  return Object.fromEntries(
    motion.states.map((state) => {
      const pose = state.layers[lid];
      return [
        state.id,
        {
          ...poseCss(layer, pose, scale),
          opacity: pose?.opacity ?? opacityOf(layer),
        },
      ];
    })
  );
}

const noop = () => undefined;

/** Below a pixel is rounding; measuring again for it would never settle. */
const SETTLED = 1;

/**
 * Texts in an auto layout measured from their words on the page, so a copy
 * with longer words than the component (a property changed) grows to fit
 * them instead of cutting them off. The sizes go back into the layout; a
 * second pass measures the same, and it stops.
 */
const sameSize = (a: TextSize | undefined, b: TextSize): boolean =>
  a !== undefined &&
  Math.abs(a.height - b.height) < SETTLED &&
  Math.abs((a.width ?? 0) - (b.width ?? 0)) < SETTLED;

const useMeasuredText = (
  /** Only a copy laid out by an auto layout uses what is measured. */
  active: boolean,
  layers: BoardItem[],
  fields: RefObject<Map<string, HTMLElement>>,
  setMeasured: (
    fn: (was: Record<string, TextSize>) => Record<string, TextSize>
  ) => void,
  /** A copy out of proportion: every text box takes the height its lines need. */
  wrap = false
) => {
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    let alive = true;
    for (const layer of layers) {
      const own = textFitOf(layer);
      const fit = wrap && own === "fixed" ? "height" : own;
      const el = fields.current.get(layer.id);
      if (fit === "fixed" || !(el instanceof HTMLTextAreaElement)) {
        continue;
      }
      void textFontReady(el, layer).then((ready) => {
        const size = ready && alive ? measureText(el, fit, layer.width) : null;
        if (!size) {
          return;
        }
        const next: TextSize = fit === "both" ? size : { height: size.height };
        // Settled against what was measured before, not the layer: the layout
        // may size a text otherwise (filling a stack), and comparing with the
        // layer then never agreed and measured again forever.
        setMeasured((was) =>
          sameSize(was[layer.id], next) ? was : { ...was, [layer.id]: next }
        );
      });
    }
    return () => {
      alive = false;
    };
  }, [active, fields, layers, setMeasured, wrap]);
};
