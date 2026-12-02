import { describe, expect, it } from "vitest";
import {
  frameSignature,
  hexOf,
} from "../../../../src/components/brandGuide/frameSignature";
import type { BoardItem } from "../../../../src/types";

const item = (over: Partial<BoardItem> & { id: string }): BoardItem =>
  ({
    body: null,
    config: null,
    fontSize: null,
    height: 100,
    imageUrl: null,
    kind: "reference",
    result: null,
    width: 100,
    x: 0,
    y: 0,
    z: 1,
    ...over,
  }) as BoardItem;

const NOT_EMAIL_SAFE = /class=|<style|<div|position:|display:flex/;
const SHAPES = /rectangles and lines/;
const SVG = /SVG/;

const frame = { height: 120, width: 480, x: 1000, y: 500 };
const fields = {
  email: "vin@viask.ai",
  name: "Vin Example",
  phone: "(555) 010-0199",
  title: "",
  website: "https://viask.ai/",
};
const options = {
  fields,
  ink: "#111111",
  logo: {
    png: "https://site.test/brand/k1/email-logo.png",
    source: "/logo.svg",
  },
  origin: "https://site.test",
};

const logo = item({
  height: 48,
  id: "logo",
  imageUrl: "/logo.svg",
  width: 120,
  x: 1000,
  y: 536,
  z: 1,
});
const rule = item({
  config: {
    fill: "#ff5500",
    stroke: "transparent",
    strokeWidth: 0,
    tool: "rect",
  },
  height: 80,
  id: "rule",
  kind: "drawing",
  width: 2,
  x: 1136,
  y: 520,
  z: 2,
});
const text = (id: string, body: string, y: number, color = "#222222") =>
  item({
    body,
    fontSize: 14,
    height: 18,
    id,
    kind: "text",
    textStyle: {
      align: null,
      color,
      family: "g:Space Grotesk",
      italic: null,
      letterSpacing: 0.05,
      lineHeight: 1.25,
      transform: null,
      weight: 600,
    },
    width: 300,
    x: 1154,
    y,
    z: 3,
  });

const layers = [
  logo,
  rule,
  text("name", "{name}", 520),
  text("title", "{title}", 540),
  text("contact", "{phone}\n{email} · {website}", 560, "#5566ff"),
];

describe("frameSignature", () => {
  const out = frameSignature(frame, layers, options);

  it("is tables with inline styles: no classes, style blocks or positioning", () => {
    expect(out.html.startsWith("<table")).toBe(true);
    expect(out.html).not.toMatch(NOT_EMAIL_SAFE);
    expect(out.html).toContain('role="presentation"');
    expect(out.width).toBe(480);
  });

  it("fills the fields and links the email, phone and website", () => {
    expect(out.html).toContain("Vin Example");
    expect(out.html).toContain('href="mailto:vin@viask.ai"');
    expect(out.html).toContain('href="tel:5550100199"');
    expect(out.html).toContain('href="https://viask.ai/"');
    expect(out.html).toContain(">viask.ai<");
    expect(out.html).not.toContain("{");
  });

  it("drops a line whose field is empty", () => {
    expect(out.text).toBe(
      "Vin Example\n(555) 010-0199\nvin@viask.ai · viask.ai"
    );
  });

  it("keeps the type: face first, px size, weight, tracking and color", () => {
    expect(out.html).toContain(
      "font-family:'Space Grotesk', Arial, Helvetica, sans-serif"
    );
    expect(out.html).toContain("font-size:14px");
    expect(out.html).toContain("line-height:18px");
    expect(out.html).toContain("font-weight:600");
    expect(out.html).toContain("letter-spacing:0.7px");
    expect(out.html).toContain("color:#5566ff");
  });

  it("serves the kit's SVG logo as its PNG, and a thin rectangle as a rule", () => {
    expect(out.html).toContain(
      'src="https://site.test/brand/k1/email-logo.png" width="120" height="48"'
    );
    expect(out.html).toContain("background-color:#ff5500");
    expect(out.warnings).toEqual([]);
  });

  it("lays the logo, the rule and the text side by side with the gaps", () => {
    // logo 0–120, rule at 136 (16 gap), text at 154 (16 gap).
    expect(out.html.match(/<td width="16"/g)).toHaveLength(2);
    // Each column keeps its distance from the frame's top.
    expect(out.html).toContain('width="120" style="padding-top:36px;"');
    expect(out.html).toContain('width="300" style="padding-top:20px;"');
  });

  it("makes a frame-sized rectangle the background", () => {
    const bg = item({
      config: {
        fill: "#0a0a0a",
        stroke: "transparent",
        strokeWidth: 0,
        tool: "rect",
      },
      height: 120,
      id: "bg",
      kind: "drawing",
      width: 480,
      x: 1000,
      y: 500,
      z: 0,
    });
    const dark = frameSignature(frame, [bg, ...layers], options);
    expect(dark.html).toContain("background-color:#0a0a0a");
    expect(dark.warnings).toEqual([]);
  });

  it("scales a frame wider than 600 down, and says so", () => {
    const wide = frameSignature(
      { height: 200, width: 1200, x: 1000, y: 500 },
      [text("n", "Hello", 520)],
      options
    );
    expect(wide.width).toBe(600);
    expect(wide.html).toContain("font-size:9px");
    expect(wide.warnings[0]).toContain("scaled to 600");
  });

  it("names what email can't carry", () => {
    const star = item({
      config: {
        fill: "#ff0000",
        stroke: "transparent",
        strokeWidth: 0,
        tool: "star",
      },
      id: "star",
      kind: "drawing",
      x: 1000,
      y: 500,
    });
    const svg = item({ id: "pic", imageUrl: "https://x.test/a.svg", x: 1300 });
    const odd = frameSignature(frame, [star, svg], options);
    expect(odd.warnings.join(" ")).toMatch(SHAPES);
    expect(odd.warnings.join(" ")).toMatch(SVG);
  });

  it("links a typed email and web address", () => {
    const typed = frameSignature(
      frame,
      [text("t", "hi@viask.ai or www.viask.ai", 520)],
      options
    );
    expect(typed.html).toContain('href="mailto:hi@viask.ai"');
    expect(typed.html).toContain('href="https://www.viask.ai"');
  });
});

describe("hexOf", () => {
  it("reads the colors a layer holds", () => {
    expect(hexOf("#abc")).toBe("#aabbcc");
    expect(hexOf("#AABBCCFF")).toBe("#aabbcc");
    expect(hexOf("#aabbcc00")).toBeNull();
    expect(hexOf("rgb(255, 0, 16)")).toBe("#ff0010");
    expect(hexOf("var(--kit-ink, #123456)")).toBe("#123456");
    expect(hexOf("transparent")).toBeNull();
    expect(hexOf(null)).toBeNull();
  });
});
