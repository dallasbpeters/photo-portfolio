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
const connects = (v: StudioValues) => (v.connect ?? "none") !== "none";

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
  range("trimFrom", "Start the path at (%)", 0, 0, 100, 1, notStack),
  range("trimTo", "End the path at (%)", 100, 0, 100, 1, notStack),
  range("direction", "Direction (°)", 0, 0, 360, 5),
  range("amplitude", "Amplitude (swing to the sides)", 0, 0, 100, 1, notStack),
  range("frequency", "Frequency (swings along)", 3, 0.5, 30, 0.5, swings),
  range("phase", "Phase (°)", 0, 0, 360, 5, swings),
  range("rotation", "Rotation (°)", 0, 0, 360, 5),
  range("twist", "Turn each copy by (°)", 6, -45, 45, 0.5),
  curve("twistCurve", "Turning curve"),
  {
    default: "none",
    key: "face",
    label: "Each copy faces",
    options: [
      { label: "Its own way (the turn above)", value: "none" },
      { label: "Along the path", value: "along" },
      { label: "The centre", value: "centre" },
      { label: "Away from the centre", value: "away" },
      { label: "Anywhere (random)", value: "random" },
    ],
    type: "select",
  },
  range("rock", "Rock each copy (°)", 0, 0, 180),
  range(
    "rockWaves",
    "Rocks along the path",
    3,
    0.5,
    20,
    0.5,
    (v) => numOr(v.rock, 0) > 0
  ),
  {
    default: "none",
    key: "alternate",
    label: "Every other copy",
    options: [
      { label: "The same", value: "none" },
      { label: "Turned half round", value: "turn" },
      { label: "Mirrored", value: "mirror" },
    ],
    type: "select",
  },
  range("offset", "Offset along its length (%)", 0, -300, 300, 5),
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
  range("symmetry", "Symmetry (ways round the centre)", 1, 1, 12),
  { default: false, key: "mirror", label: "Mirror it", type: "checkbox" },
  {
    default: "none",
    key: "connect",
    label: "Connect the copies",
    options: [
      { label: "Not connected", value: "none" },
      { label: "In a chain", value: "chain" },
      { label: "With a smooth curve", value: "smooth" },
      { label: "In a closed loop", value: "loop" },
      { label: "Each to the centre", value: "centre" },
      { label: "As a web (each to one further on)", value: "web" },
    ],
    type: "select",
  },
  range(
    "skip",
    "Web: join to the copy this many on",
    7,
    2,
    120,
    1,
    isOneOf("connect", "none", "web")
  ),
  range(
    "connectWeight",
    "Connecting line weight",
    1.5,
    0.25,
    12,
    0.25,
    connects
  ),
  {
    default: "one",
    key: "connectColour",
    label: "Connecting line colour",
    options: [
      { label: "The last colour (ink)", value: "one" },
      { label: "Each copy's own", value: "copies" },
    ],
    type: "select",
    when: connects,
  },
  range(
    "connectOpacity",
    "Connecting line opacity (%)",
    100,
    5,
    100,
    1,
    connects
  ),
  {
    default: false,
    key: "connectFront",
    label: "Lines in front of the shapes",
    type: "checkbox",
    when: connects,
  },
  {
    default: false,
    key: "hideShapes",
    label: "Lines only (hide the shapes)",
    type: "checkbox",
    when: connects,
  },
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
      face: "along",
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
      face: "along",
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
      face: "along",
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
  {
    name: "String art",
    values: {
      colourBy: "blend",
      connect: "web",
      connectColour: "copies",
      connectWeight: 0.75,
      count: 90,
      path: "ring",
      shape: "circle",
      sizeFrom: 0.75,
      sizeTo: 0.75,
      skip: 31,
      twist: 0,
    },
  },
  {
    name: "Fan of petals",
    values: {
      colourBy: "along",
      count: 18,
      face: "away",
      offset: 100,
      path: "ring",
      rotation: 270,
      shape: "petal",
      sizeFrom: 30,
      sizeTo: 30,
      spread: 4,
      twist: 0,
    },
  },
  {
    name: "Kaleidoscope",
    values: {
      colourBy: "blend",
      count: 40,
      face: "along",
      mirror: true,
      path: "loops",
      shape: "triangle",
      sizeFrom: 2,
      sizeTo: 6,
      spread: 70,
      symmetry: 6,
      trimTo: 50,
      turns: 2,
      twist: 0,
    },
  },
  {
    name: "Rocking bars",
    values: {
      alternate: "mirror",
      count: 60,
      path: "line",
      rock: 50,
      rockWaves: 2,
      shape: "bar",
      sizeFrom: 10,
      sizeTo: 10,
      spread: 90,
      twist: 0,
    },
  },
  {
    name: "Beads on a thread",
    values: {
      connect: "smooth",
      connectWeight: 2,
      count: 48,
      path: "spiral",
      shape: "circle",
      sizeFrom: 1.5,
      sizeTo: 5,
      turns: 2.5,
      twist: 0,
    },
  },
];
