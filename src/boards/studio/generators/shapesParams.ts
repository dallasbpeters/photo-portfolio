import type { StudioParam, StudioValues } from "../types";
import { numOr } from "./cellField";
import { colourParams, groundParams, isOneOf } from "./patternCommon";

/**
 * The Shapes tool's settings, grouped as the panel lists them: the shape,
 * the path it repeats along, how it turns, how it grows, colour and fade,
 * depth. Every "curve" bends a change along the copies: 0 is even, above 0
 * holds back and rushes at the end, below 0 rushes first and settles.
 */

export const SHAPES_BG = "#f4efe6";

const isPath = (...paths: string[]) => isOneOf("path", "spiral", ...paths);
const isShape = (...shapes: string[]) => isOneOf("shape", "square", ...shapes);
const notStack = (v: StudioValues) => v.path !== "centre";
const swings = (v: StudioValues) => numOr(v.amplitude, 0) > 0;
const deep = (v: StudioValues) => numOr(v.depth, 0) > 0;

const range = (
  key: string,
  label: string,
  defaultValue: number,
  min: number,
  max: number,
  step?: number,
  when?: (v: StudioValues) => boolean
): StudioParam => ({
  default: defaultValue,
  key,
  label,
  max,
  min,
  type: "range",
  ...(step === undefined ? {} : { step }),
  ...(when ? { when } : {}),
});

/** A curve setting: -1 to 1, 0 is even. */
const curve = (
  key: string,
  label: string,
  when?: (v: StudioValues) => boolean
) => range(key, label, 0, -1, 1, 0.05, when);

export const SHAPES_PARAMS: StudioParam[] = [
  {
    default: "square",
    key: "shape",
    label: "Shape",
    options: [
      { label: "Square", value: "square" },
      { label: "Circle", value: "circle" },
      { label: "Triangle", value: "triangle" },
      { label: "Polygon", value: "polygon" },
      { label: "Star", value: "star" },
      { label: "Petal", value: "petal" },
      { label: "Bar", value: "bar" },
      { label: "Line", value: "line" },
    ],
    type: "select",
  },
  range(
    "sides",
    "Sides (points for a star)",
    6,
    3,
    16,
    1,
    isShape("polygon", "star")
  ),
  range("stretch", "Stretch (wide to tall)", 0, -90, 90, 1),
  {
    default: "spiral",
    key: "path",
    label: "Repeat along",
    options: [
      { label: "A spiral", value: "spiral" },
      { label: "A ring", value: "ring" },
      { label: "A line", value: "line" },
      { label: "A grid", value: "grid" },
      { label: "Loops", value: "loops" },
      { label: "A rose", value: "rose" },
      { label: "One point (a stack)", value: "centre" },
    ],
    type: "select",
  },
  range("count", "Copies", 120, 1, 800),
  range(
    "turns",
    "Turns (petals for a rose)",
    4,
    0.5,
    20,
    0.5,
    isPath("spiral", "loops", "rose")
  ),
  range("spread", "Reach (%)", 80, 5, 200, 1, notStack),
  curve("spacingCurve", "Spacing curve", notStack),
  range("direction", "Direction (°)", 0, 0, 360, 5),
  range("amplitude", "Amplitude (swing to the sides)", 0, 0, 100, 1, notStack),
  range("frequency", "Frequency (swings along)", 3, 0.5, 30, 0.5, swings),
  range("phase", "Phase (°)", 0, 0, 360, 5, swings),
  range("rotation", "Rotation (°)", 0, 0, 360, 5),
  range("twist", "Turn each copy by (°)", 6, -45, 45, 0.5),
  curve("twistCurve", "Turning curve"),
  {
    default: false,
    key: "follow",
    label: "Face along the path",
    type: "checkbox",
  },
  range("sizeFrom", "Size at the start (%)", 4, 0.5, 100, 0.5),
  range("sizeTo", "Size at the end (%)", 12, 0.5, 100, 0.5),
  curve("sizeCurve", "Size curve"),
  range("steps", "Steps (0 for smooth)", 0, 0, 24, 1),
  {
    default: "fill",
    key: "style",
    label: "Drawn as",
    options: [
      { label: "Filled", value: "fill" },
      { label: "Outlines", value: "outline" },
      { label: "Filled and outlined", value: "both" },
    ],
    type: "select",
    when: (v) => v.shape !== "line",
  },
  range(
    "weight",
    "Line weight",
    2,
    0.25,
    16,
    0.25,
    (v) => v.style !== "fill" || v.shape === "line"
  ),
  {
    default: "step",
    key: "colourBy",
    label: "Colour",
    options: [
      { label: "Each copy in turn", value: "step" },
      { label: "Blend along the copies", value: "blend" },
      { label: "Bands along the copies", value: "along" },
      { label: "One colour", value: "one" },
    ],
    type: "select",
  },
  curve(
    "colourCurve",
    "Colour curve",
    isOneOf("colourBy", "step", "blend", "along")
  ),
  range("opacityFrom", "Opacity at the start (%)", 100, 0, 100),
  range("opacityTo", "Opacity at the end (%)", 100, 0, 100),
  curve("fadeCurve", "Fade curve"),
  range("depth", "Depth (layers)", 0, 0, 40),
  range("depthLength", "Depth length (%)", 6, 0.5, 40, 0.5, deep),
  range("depthAngle", "Depth angle (°)", 135, 0, 360, 5, deep),
  range("shade", "Depth shade", 45, 0, 100, 1, deep),
  range("jitter", "Jitter", 0, 0, 100),
  range("cx", "Centre across (%)", 50, -50, 150),
  range("cy", "Centre down (%)", 50, -50, 150),
  ...colourParams(4, "Colours"),
  ...groundParams(SHAPES_BG),
];

export const SHAPES_LOOKS: { name: string; values: StudioValues }[] = [
  { name: "Spiral of squares", values: {} },
  {
    name: "Tunnel",
    values: {
      count: 40,
      path: "centre",
      sizeCurve: -0.5,
      sizeFrom: 100,
      sizeTo: 4,
      style: "outline",
      twist: 5,
    },
  },
  {
    name: "Stacked blocks",
    values: {
      colourBy: "blend",
      count: 9,
      depth: 24,
      depthLength: 10,
      path: "line",
      shape: "square",
      sizeFrom: 9,
      sizeTo: 18,
      spread: 75,
      twist: 0,
    },
  },
  {
    name: "Bars that bunch",
    values: {
      colourBy: "blend",
      count: 18,
      direction: 90,
      opacityFrom: 100,
      opacityTo: 35,
      path: "line",
      shape: "bar",
      sizeCurve: 0.5,
      sizeFrom: 70,
      sizeTo: 30,
      spacingCurve: -0.6,
      spread: 50,
      twist: 0,
    },
  },
  {
    name: "Twisted ring",
    values: {
      count: 72,
      follow: true,
      path: "ring",
      shape: "polygon",
      sides: 6,
      sizeFrom: 22,
      sizeTo: 22,
      style: "outline",
      twist: 0,
      weight: 1.5,
    },
  },
  {
    name: "Wave of lines",
    values: {
      amplitude: 60,
      count: 140,
      follow: true,
      frequency: 2,
      path: "line",
      rotation: 90,
      shape: "line",
      sizeFrom: 14,
      sizeTo: 14,
      spread: 95,
      twist: 0,
    },
  },
  {
    name: "Rose of petals",
    values: {
      colourBy: "along",
      count: 260,
      follow: true,
      path: "rose",
      shape: "petal",
      sizeFrom: 5,
      sizeTo: 5,
      turns: 4,
      twist: 0,
    },
  },
  {
    name: "Stepped spiral",
    values: {
      colourBy: "blend",
      count: 90,
      depth: 8,
      depthLength: 3,
      shape: "circle",
      sizeFrom: 2,
      sizeTo: 16,
      steps: 6,
      turns: 3,
      twist: 0,
    },
  },
];
