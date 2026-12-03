import type { CSSProperties } from "react";
import {
  EASING_CSS,
  type LayerPose,
  playedTransition,
} from "../../../config/componentMotion";
import type { BoardItem } from "../../types";
import { layerOpacity } from "../creative/layerOpacity";
import { rotationOf } from "../creative/rotate";
import { type BrandComponent, innerId, scaleOf } from "./model";

/**
 * A component's transition, played where it is drawn (InstanceLayers): on
 * the board, in the page builder, and on a published site, which has no
 * React. Each moving layer carries its pose in both states as CSS variables,
 * and one set of rules (MOTION_CSS) plays between them: an animation for
 * load and loop, a transition for hover, click and in view. With reduced
 * motion asked for, it shows the end state without moving.
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** One layer's transform and opacity in a state, in drawn pixels. */
export const poseCss = (
  layer: BoardItem,
  pose: LayerPose | undefined,
  scale: { sx: number; sy: number }
) => {
  const dw = (pose?.dw ?? 0) * scale.sx;
  const dh = (pose?.dh ?? 0) * scale.sy;
  const tx = (pose?.dx ?? 0) * scale.sx + dw / 2;
  const ty = (pose?.dy ?? 0) * scale.sy + dh / 2;
  const kx = layer.width > 0 ? (layer.width + dw) / layer.width : 1;
  const ky = layer.height > 0 ? (layer.height + dh) / layer.height : 1;
  const turn = rotationOf(layer) + (pose?.dr ?? 0);
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    opacity: pose?.opacity ?? layerOpacity(layer),
    transform: `translate(${round(tx)}px, ${round(ty)}px) rotate(${round(turn)}deg) scale(${round(kx)}, ${round(ky)})`,
  };
};

export interface InstanceMotion {
  /** Attributes and variables on the instance. */
  host: { "data-motion": string; style: Vars };
  /** Variables on one drawn layer, or null when it doesn't move. */
  layer: (layer: BoardItem) => Vars | null;
}

const samePose = (a: LayerPose | undefined, b: LayerPose | undefined) =>
  JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});

export const instanceMotion = (
  component: BrandComponent,
  item: Pick<BoardItem, "height" | "id" | "width">
): InstanceMotion | null => {
  const played = playedTransition(component.placement.motion);
  if (!played) {
    return null;
  }
  const { from, to, transition } = played;
  const scale = scaleOf(item, component);
  const lids = new Map(
    component.layers.map((l) => [innerId(item.id, l.lid), l.lid])
  );
  return {
    host: {
      "data-motion": transition.trigger,
      style: {
        "--motion-delay": `${transition.delay}ms`,
        "--motion-duration": `${transition.duration}ms`,
        "--motion-ease": EASING_CSS[transition.easing],
      },
    },
    layer: (layer) => {
      const lid = lids.get(layer.id);
      const a = lid ? from.layers[lid] : undefined;
      const b = lid ? to.layers[lid] : undefined;
      if (!lid || samePose(a, b)) {
        return null;
      }
      const start = poseCss(layer, a, scale);
      const end = poseCss(layer, b, scale);
      return {
        "--motion-from": start.transform,
        "--motion-from-opacity": start.opacity,
        "--motion-to": end.transform,
        "--motion-to-opacity": end.opacity,
        opacity: start.opacity,
        transform: start.transform,
      };
    },
  };
};

const MOVES = ".instance[data-motion] > [data-moves]";
const PLAYED =
  "animation: instance-motion var(--motion-duration) var(--motion-ease) var(--motion-delay)";
const SHOWN = "transform: var(--motion-to); opacity: var(--motion-to-opacity)";

/** The rules that play every component's transition. */
export const MOTION_CSS = `.instance__action{position:absolute;inset:0;z-index:1;pointer-events:auto;cursor:pointer;border:0;padding:0;background:transparent;color:inherit}
.instance__action[hidden]{display:none}
.instance[data-motion="variants"]>.instance__action{z-index:0}
.instance[data-motion="variants"]>.instance__layer{pointer-events:none;transition:transform var(--motion-duration,200ms) var(--motion-ease,ease),opacity var(--motion-duration,200ms) var(--motion-ease,ease)}
@media(prefers-reduced-motion:reduce){.instance[data-motion="variants"]>.instance__layer{transition:none}}
@keyframes instance-motion{from{transform:var(--motion-from);opacity:var(--motion-from-opacity)}to{${SHOWN}}}
.instance[data-motion="hover"],.instance[data-motion="click"]{pointer-events:auto}
.instance[data-motion="click"]{cursor:pointer}
.instance[data-motion="hover"]>*,.instance[data-motion="click"]>*{pointer-events:none}
.instance[data-motion="loop"]>[data-moves]{${PLAYED} infinite alternate both}
.instance[data-motion="load"]>[data-moves]{${PLAYED} 1 normal both}
.instance[data-motion="hover"]>[data-moves],.instance[data-motion="click"]>[data-moves],.instance[data-motion="inView"]>[data-moves]{transition:transform var(--motion-duration) var(--motion-ease) var(--motion-delay),opacity var(--motion-duration) var(--motion-ease) var(--motion-delay)}
.instance[data-motion="hover"]:hover>[data-moves],.instance[data-motion-on]>[data-moves]{${SHOWN}}
@media (prefers-reduced-motion: reduce){${MOVES}{animation:none;transition:none}.instance[data-motion="loop"]>[data-moves],.instance[data-motion="load"]>[data-moves],.instance[data-motion="inView"]>[data-moves]{${SHOWN}}}`;

/**
 * Click and in view, which CSS can't see: a click toggles the end state, and
 * scrolling into view shows it. Passed to a published page as source, so it
 * names nothing from outside itself; an instance is only set up once.
 */
export function runInstanceMotion(
  root: ParentNode,
  win: { IntersectionObserver?: typeof IntersectionObserver }
) {
  const io = win.IntersectionObserver
    ? new win.IntersectionObserver(
        (seen) => {
          for (const entry of seen) {
            if (entry.isIntersecting) {
              io?.unobserve(entry.target);
              entry.target.setAttribute("data-motion-on", "");
            }
          }
        },
        { threshold: 0.2 }
      )
    : null;
  for (const el of Array.from(
    root.querySelectorAll<HTMLElement>(
      '[data-motion="click"],[data-motion="inView"]'
    )
  )) {
    if (el.hasAttribute("data-motion-ready")) {
      continue;
    }
    el.setAttribute("data-motion-ready", "");
    if (el.dataset.motion === "click") {
      el.addEventListener("click", () => el.toggleAttribute("data-motion-on"));
    } else if (io) {
      io.observe(el);
    } else {
      el.setAttribute("data-motion-on", "");
    }
  }
}

/** The rules, added to the app's page once. */
export const ensureMotionCss = (doc: Document) => {
  if (doc.getElementById("instance-motion-css")) {
    return;
  }
  const style = doc.createElement("style");
  style.id = "instance-motion-css";
  style.textContent = MOTION_CSS;
  doc.head.append(style);
};
