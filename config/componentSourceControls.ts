import {
  type Draw,
  escapeJsx,
  type Markup,
  withSlots,
} from "./componentSourceParts.js";
import {
  progressAria,
  progressPercent,
  progressValueText,
} from "./conceptProgress.js";
import { selectedCss, selectedTokens } from "./conceptSelected.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/** Markup for a button group and a progress bar (componentSource.ts). */

/** A joined row of buttons; each button keeps its own kit style and props. */
export const buttonGroupMarkup = (
  el: ReviewConceptElement,
  draw: Draw
): Markup => ({
  attrs: `role="group" aria-label=${JSON.stringify(el.text.trim() || "Actions")}`,
  css: `& { display: inline-flex; max-width: 100%; min-width: 0; padding: 0; }
&__slots { display: inline-flex; flex-direction: row; max-width: 100%; gap: 0; }
&__slot[data-slot="body"] { flex-direction: row; flex-wrap: nowrap; gap: 0; padding: 0; }
&__items[data-layout="row"] { flex-wrap: nowrap; gap: 0; }
&__items[data-layout="row"] > * { border-radius: 0 !important; }
&__items[data-layout="row"] button { border-radius: 0 !important; }
&__items[data-layout="row"] > :first-child button { border-start-start-radius: var(--&-radius) !important; border-end-start-radius: var(--&-radius) !important; }
&__items[data-layout="row"] > :last-child button { border-start-end-radius: var(--&-radius) !important; border-end-end-radius: var(--&-radius) !important; }
&__items[data-layout="row"] > * + * { margin-inline-start: -1px; }
&__slots[data-dividers] &__items[data-layout="row"] > :nth-child(n + 2) button { border-inline-start: 1px solid color-mix(in srgb, var(--&-color, currentColor) 35%, transparent) !important; }${selectedGroupCss(el)}`,
  tag: "div",
  ...(el.selected ? { tokens: selectedTokens(el.selected) } : {}),
  ...withSlots({ ...el, dividers: el.dividers !== false }, draw, ""),
});

/**
 * A selectable group: the segment marked aria-pressed="true" (or, in the
 * markup as drawn, the instance's selected one) takes the selected look.
 */
const selectedGroupCss = (el: ReviewConceptElement): string => {
  if (!el.selected) {
    return "";
  }
  const v = (name: string) => `var(--&-${name})`;
  const n = (el.selectedIndex ?? 0) + 1;
  const inset =
    el.selected.look === "inset"
      ? `\n&__slots { padding: ${v("selected-inset")}; }`
      : "";
  return `${inset}\n${selectedCss(`&__items button[aria-pressed="true"], &__items[data-layout="row"] > :nth-child(${n}) button:not([aria-pressed="false"])`, v, el.selected.look)}`;
};

export const progressMarkup = (el: ReviewConceptElement): Markup => {
  const fill = Math.round(progressPercent(el) * 100) / 100;
  const aria = progressAria(el);
  const shown = progressValueText(el);
  const showValue = el.showValue !== false;
  const label =
    el.text || showValue
      ? `<span className="@@__label">\n  <span>${escapeJsx(el.text)}</span>${showValue ? `\n  <span>${escapeJsx(shown)}</span>` : ""}\n</span>\n`
      : "";
  return {
    body: `${label}<span className="@@__track" role="progressbar" aria-label=${JSON.stringify(el.text || shown)} aria-valuemin={0} aria-valuemax={${aria.max}} aria-valuenow={${aria.now}} aria-valuetext=${JSON.stringify(aria.text)}>\n  <span className="@@__fill" style={{ inlineSize: "${fill}%" }} />\n</span>`,
    // The element's fill is the track; the box around them stays clear.
    css: `& { display: flex; flex-direction: column; gap: 0.5em; width: 100%; min-width: 8rem; background: transparent; border-radius: 0; }
&__label { display: flex; gap: 1em; justify-content: space-between; }
&__label > span:last-child { font-variant-numeric: tabular-nums; }
&__track { display: block; inline-size: 100%; min-inline-size: 3rem; block-size: var(--&-bar-height, 6px); overflow: hidden; background: var(--&-background); border-radius: var(--&-radius); }
&__fill { display: block; block-size: 100%; background: var(--&-accent, currentColor); border-radius: inherit; }`,
    tag: "div",
  };
};
