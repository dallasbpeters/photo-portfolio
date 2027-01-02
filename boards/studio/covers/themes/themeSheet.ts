import { BLANK_ITEM } from "../../../../components/admin/boardEditor/placement";
import type { CoverColors } from "../../../../config/coverScene";
import type { SafeZone } from "../../../../config/socialSizes";
import type { TextAlign, TextStyle } from "../../../../config/textStyle";
import type { BoardItem } from "../../../../types";
import type { Box } from "../../../creative/creativeModel";
import type { DrawingConfig } from "../../../drawing/drawing";
import type { ItemFilter } from "../../../filters/filterModel";
import { newItemId } from "../../../io/newItemId";
import { fitWords, type Measure, type ThemeFace } from "./fitWords";
import { type Base, FLAT } from "./flatArt";
import type { Draw } from "./linework";
import { contrast, lightOf, type Tone, tonesOf } from "./themeColors";
import { fadeUrl } from "./themeFills";
import {
  bleed,
  LEAST,
  LEAST_TEXT,
  leastOf,
  type Stage,
  stageOf,
} from "./themeStage";

/**
 * What a theme's layouts are built on: a page of layers of the same kinds the
 * frame editor places, so every word, shape and picture a layout puts down
 * can be picked up and changed there.
 */

/** What is typed for a cover. Named as an Airtable row would fill them. */
export interface CoverWords {
  body: string;
  headline: string;
  /** A topic, in small type. */
  label: string;
}

export type SlotName = "image" | keyof CoverWords;

/** What a face is for: running text, titles, and labels. */
export type FacePart = "body" | "headline" | "mono";

export interface ThemeAsk {
  colors: CoverColors;
  /** The weights the brand has of each face, where it says. */
  cuts?: Partial<Record<FacePart, readonly number[]>>;
  /** Which of a theme's drawings, where there is no picture. */
  drawing: number;
  /** Font refs (config/fontRef.ts); null for the board's own face. */
  faces: Record<FacePart, string | null>;
  frame: { height: number; width: number };
  /** A picture's address. */
  image: string | null;
  ink: string;
  /** The smallest type that can be read on it, where it is printed. */
  least?: number;
  /** The brand's logo for each ground, and its shape. */
  logo: Record<"dark" | "light", { aspect: number; url: string } | null>;
  measure: Measure;
  /** The brand's name, for a brand with no logo. */
  name: string;
  paper: string;
  /** What a network crops or covers, at this size. */
  safe?: SafeZone;
  /** Which ground, by its place in tonesOf. */
  tone: number;
  words: CoverWords;
}

const SPACE = /\s+/;

/** The plain text box's own padding on the board (itemBodies.css). */
const TEXT_PAD = 4;
/** Below the last line, for the tails of letters under a tight leading. */
const TAIL = 0.34;
/** A stage this many times as wide as it is tall is a banner. */
const BAND = 2.2;
/** A share of the frame this large under an app's buttons makes it a story. */
const OVER = 0.18;
/** The contrast words need with what is behind them. */
const READS = 4.5;
/** The room around words on a label with a ground of its own, in em. */
const PILL_PAD = 0.5;

/** The weight a face has that is closest: a browser fakes one it hasn't. */
const nearest = (cuts: readonly number[], weight: number): number =>
  cuts.reduce(
    (best, cut) =>
      Math.abs(cut - weight) < Math.abs(best - weight) ? cut : best,
    cuts[0] ?? weight
  );

export interface Look {
  align?: TextAlign;
  color?: string;
  face?: ThemeFace;
  leading?: number;
  /** The most it can be set at, as a share of the cover's short side. */
  most?: number;
  size?: number;
  slot?: SlotName;
  turn?: number;
  upper?: boolean;
}

export class ThemeSheet {
  private z = 1;
  private readonly stage: Stage;
  readonly ask: ThemeAsk;
  readonly items: BoardItem[] = [];
  readonly tone: Tone;
  readonly tones: Tone[];
  readonly h: number;
  /** The margin. */
  readonly m: number;
  /** The short side, which sizes everything. */
  readonly u: number;
  readonly w: number;
  readonly wide: boolean;

  constructor(ask: ThemeAsk) {
    this.ask = ask;
    this.stage = stageOf(ask.frame, ask.safe);
    this.w = this.stage.width;
    this.h = this.stage.height;
    this.u = Math.min(this.w, this.h);
    this.m = Math.round(this.u * 0.065);
    this.wide = this.w / this.h > 1.25;
    this.tones = tonesOf(ask);
    this.tone = this.at(0);
  }

  /** Too long and low, or too small, for a page's layouts. */
  get band(): boolean {
    return this.w / this.h > BAND || (this.wide && this.card);
  }

  /** Printed so small that its small type has to be set larger. */
  private get card(): boolean {
    return this.small < (this.ask.least ?? 0) * 0.8;
  }

  private get small(): number {
    // A wide cover is shown smaller for its height, so its small type is larger.
    return this.u * (this.wide ? 0.029 : 0.021);
  }

  /** A story, with the app's own buttons over its foot, or a tall card. */
  get story(): boolean {
    const over = this.stage.past.bottom > this.ask.frame.height * OVER;
    return !this.wide && (over || this.card);
  }

  /** The foot of the frame, below the stage. */
  get floor(): number {
    return this.h + this.stage.past.bottom;
  }

  /** Whether nothing at all is written on it. */
  get bare(): boolean {
    return !(this.ask.words.headline.trim() || this.ask.words.body.trim());
  }

  /** This cover's ground, or one further along the series. */
  at(further: number): Tone {
    const i = (this.ask.tone + further) % this.tones.length;
    return this.tones[i] as Tone;
  }

  /** Another ground that the words on this one also read on. */
  under(): Tone {
    const { ground, words } = this.tone;
    const other = [4, 3, 2, 1]
      .map((further) => this.at(further))
      .filter((tone) => tone.ground !== ground);
    return (
      other.find((tone) => contrast(tone.ground, words) >= READS) ??
      other.sort(
        (a, b) => contrast(b.ground, words) - contrast(a.ground, words)
      )[0] ??
      this.tone
    );
  }

  get base(): Base {
    const { accent, main, second } = this.ask.colors;
    return { accent, ink: this.ask.ink, main, paper: this.ask.paper, second };
  }

  get all(): Box {
    return { height: this.h, width: this.w, x: 0, y: 0 };
  }

  /**
   * One of the brand's faces. Titles are set in its headline face, running
   * text in its body face, and labels in its mono face.
   */
  face(which: FacePart, weight: number, tracking = 0): ThemeFace {
    return {
      ref: this.ask.faces[which],
      tracking,
      weight: nearest(this.ask.cuts?.[which] ?? [], weight),
    };
  }

  private push(box: Box, item: Partial<BoardItem>): void {
    this.items.push({
      ...BLANK_ITEM,
      height: Math.round(box.height),
      width: Math.round(box.width),
      x: Math.round(box.x + this.stage.past.left),
      y: Math.round(box.y + this.stage.past.top),
      ...item,
      id: newItemId(),
      z: this.z,
    } as BoardItem);
    this.z += 1;
  }

  /** A box as it is drawn: on past the stage, where it is on its edge. */
  bleed(box: Box): Box {
    return bleed(box, this.stage);
  }

  shape(box: Box, config: Partial<DrawingConfig>): void {
    const whole: DrawingConfig = {
      fill: null,
      opacity: 1,
      radius: 0,
      stroke: "#00000000",
      strokeWidth: 0,
      tool: "rect",
      ...config,
    };
    this.push(this.bleed(box), {
      config: whole as unknown as Record<string, unknown>,
      kind: "drawing",
    });
  }

  fill(box: Box, color: string): void {
    this.shape(box, { fill: color });
  }

  /** A hairline across or down. */
  rule(x: number, y: number, long: number, color: string, down = false): void {
    const thick = Math.max(1, this.u * 0.0018);
    this.fill(
      {
        height: down ? long : thick,
        width: down ? thick : long,
        x: down ? x - thick / 2 : x,
        y: down ? y : y - thick / 2,
      },
      color
    );
  }

  /** One flat color, partly see-through. */
  veil(box: Box, color: string, opacity: number): void {
    this.shape(box, { fill: color, opacity });
  }

  /** A box that runs from color to color. A Studio picture fill, as the
   *  editor makes, so it can be replaced or turned off there. */
  fade(box: Box, stops: readonly string[], way: "across" | "down"): void {
    this.shape(box, {
      fill: stops[0] ?? null,
      fillImage: fadeUrl(this.bleed(box), stops, way),
    });
  }

  /** A path drawn for a box of this size. */
  path(box: Box, d: string, color: string, stroke = 0, opacity = 1): void {
    if (!d) {
      return;
    }
    this.shape(box, {
      d,
      fill: stroke ? "#00000000" : color,
      opacity,
      stroke: stroke ? color : "#00000000",
      strokeWidth: stroke,
      tool: "vector",
      viewHeight: Math.round(box.height),
      viewWidth: Math.round(box.width),
    });
  }

  /** One of a set of line drawings, in this cover's colors. */
  draw(box: Box, set: readonly Draw[], tone = this.tone, turn = 0): void {
    const pick = set[(this.ask.drawing + turn) % set.length];
    if (!pick) {
      return;
    }
    const size = this.bleed(box);
    const made = pick(size.width, size.height);
    const line = Math.max(1, this.u * 0.0022) * (made.weight ?? 1);
    this.path(size, made.fill ?? "", tone.line);
    this.path(size, made.stroke ?? "", tone.line, line);
    this.path(size, made.pop ?? "", tone.pop);
  }

  /** A flat picture, in the cover's colors. */
  flat(box: Box, tone = this.tone): void {
    const size = this.bleed(box);
    const art = FLAT[this.ask.drawing % FLAT.length];
    for (const part of art?.(size.width, size.height, tone, this.base) ?? []) {
      this.path(size, part.d, part.color);
    }
  }

  /** The cover's picture, or what the layout has where there is none. */
  picture(
    box: Box,
    empty: () => void,
    look: { filter?: ItemFilter; fit?: "contain"; radius?: number } = {}
  ): void {
    const { image } = this.ask;
    if (!image) {
      empty();
      return;
    }
    this.push(look.fit ? box : this.bleed(box), {
      config: {
        coverSlot: "image" satisfies SlotName,
        ...(look.filter ? { filter: look.filter } : {}),
        ...(look.fit ? { fit: look.fit } : {}),
        ...(look.radius ? { radius: Math.round(look.radius) } : {}),
      },
      imageUrl: image,
      kind: "reference",
      thumbUrl: image,
    });
  }

  /** Words already broken into lines. Returns where they end. */
  lines(
    at: { width: number; x: number; y: number },
    lines: readonly string[],
    look: Look & { face: ThemeFace; size: number }
  ): number {
    const leading = look.leading ?? 1.3;
    const tall = look.size * lines.length * leading;
    if (lines.every((line) => !line.trim())) {
      return at.y;
    }
    const textStyle: TextStyle = {
      align: look.align ?? "left",
      color: look.color ?? this.tone.words,
      family: look.face.ref,
      italic: null,
      letterSpacing: look.face.tracking || null,
      lineHeight: leading,
      transform: look.upper ? "uppercase" : null,
      weight: look.face.weight,
    };
    this.push(
      {
        height: tall + look.size * TAIL + TEXT_PAD * 2,
        width: at.width + TEXT_PAD * 2,
        x: at.x - TEXT_PAD,
        y: at.y - TEXT_PAD,
      },
      {
        body: lines.join("\n"),
        config: look.slot ? { coverSlot: look.slot } : null,
        fontSize: Math.max(
          Math.floor(leastOf(LEAST, this.u)),
          look.size < LEAST.size ? Math.floor(look.size) : Math.round(look.size)
        ),
        kind: "text",
        textStyle,
        ...(look.turn ? { rotation: look.turn } : {}),
      }
    );
    return at.y + tall;
  }

  private fit(
    box: Pick<Box, "height" | "width">,
    look: Look & { face: ThemeFace },
    leading: number,
    text = this.ask.words.headline
  ) {
    const { measure } = this.ask;
    return fitWords({
      face: look.face,
      height: box.height,
      leading,
      // Capitals are set by the layer, so they are measured as capitals.
      measure: look.upper
        ? (line, face) => measure(line.toUpperCase(), face)
        : measure,
      most: this.u * (look.most ?? 0.12),
      text,
      width: box.width,
    });
  }

  /** The title, as large as its box and the theme allow. Returns its foot. */
  title(box: Box, look: Look & { face: ThemeFace }, text?: string): number {
    const leading = look.leading ?? 1.05;
    const fitted = this.fit(box, look, leading, text);
    return this.lines(box, fitted.lines, {
      slot: "headline",
      ...look,
      leading,
      size: fitted.size,
    });
  }

  /** How tall the title comes out, to set it from its foot or its middle. */
  titleHeight(
    box: Pick<Box, "height" | "width">,
    look: Look & { face: ThemeFace },
    text = this.ask.words.headline
  ): number {
    const leading = look.leading ?? 1.05;
    const fitted = this.fit(box, look, leading, text);
    return fitted.lines.length * fitted.size * leading;
  }

  /** A size for running text, by how large the cover is. */
  get textSize(): number {
    return Math.max(leastOf(LEAST_TEXT, this.u), this.u * 0.033);
  }

  /** A few lines of running text, cut to none when there are none. */
  body(at: { width: number; x: number; y: number }, look: Look = {}): number {
    const face = look.face ?? this.face("body", 400);
    const size = Math.max(look.size ?? this.textSize, this.smallSize);
    return this.lines(
      at,
      this.wrap(this.ask.words.body, at.width, size, face),
      {
        leading: 1.38,
        slot: "body",
        ...look,
        face,
        size,
      }
    );
  }

  /** How tall the running text comes out, to set it from its foot. */
  bodyHeight(width: number, look: Look = {}): number {
    const face = look.face ?? this.face("body", 400);
    const size = Math.max(look.size ?? this.textSize, this.smallSize);
    return (
      this.wrap(this.ask.words.body, width, size, face).length *
      size *
      (look.leading ?? 1.38)
    );
  }

  private wrap(
    text: string,
    width: number,
    size: number,
    face: ThemeFace
  ): string[] {
    const out: string[] = [];
    let line = "";
    for (const word of text.split(SPACE).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.ask.measure(next, face) * size > width * 0.97) {
        out.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    return line ? [...out, line] : out;
  }

  get smallSize(): number {
    return Math.max(
      leastOf(LEAST, this.u),
      this.ask.least ?? 0,
      this.w / this.h > BAND
        ? Math.max(this.h * 0.064, this.w * 0.014)
        : this.small
    );
  }

  /** The label, in small even type, on one line. */
  label(at: { width: number; x: number; y: number }, look: Look = {}): number {
    const { label } = this.ask.words;
    const face = look.face ?? this.face("mono", 400);
    const text = look.upper ? label.toUpperCase() : label;
    const wide = Math.max(0.01, this.ask.measure(text, face));
    const size = Math.min(
      look.size ?? this.smallSize,
      (at.width * 0.98) / wide
    );
    return this.lines(at, [label], { slot: "label", ...look, face, size });
  }

  /** The label on a ground of its own, at a slant. */
  pill(
    at: { x: number; y: number },
    {
      align = "left",
      ground,
      turn = 0,
      words,
    }: {
      align?: "left" | "center" | "right";
      ground: string;
      turn?: number;
      words: string;
    }
  ): void {
    const text = this.ask.words.label;
    if (!text.trim()) {
      return;
    }
    const face = this.face("body", 600, -0.01);
    const size = this.u * 0.032;
    const width =
      (this.ask.measure(text, face) * 1.05 + PILL_PAD * 2 + 0.1) * size;
    const shift = { center: width / 2, left: 0, right: width }[align];
    this.push(
      { height: size * (1.2 + PILL_PAD * 2), width, x: at.x - shift, y: at.y },
      {
        body: text,
        config: { coverSlot: "label" satisfies SlotName },
        fontSize: Math.round(size),
        kind: "text",
        rotation: turn || undefined,
        textStyle: {
          align: "center",
          background: ground,
          backgroundPadding: PILL_PAD,
          backgroundRadius: 1.1,
          color: words,
          family: face.ref,
          italic: null,
          letterSpacing: face.tracking,
          lineHeight: 1.2,
          transform: null,
          weight: face.weight,
        },
      }
    );
  }

  /**
   * The brand's logo for this ground, or its name. `foot` sits it on a line.
   * On a ground that is one of the logo's own colors, or a busy one, it gets
   * a piece of paper of its own: a logo is never recolored to fit.
   */
  logo(
    at: { foot: number; x: number },
    look: {
      align?: "center" | "left" | "right";
      ground?: string;
      plate?: boolean;
      /** The most it is in height, for a logo as tall as it is wide. */
      tall?: number;
      width?: number;
    } = {}
  ): void {
    const { align = "left", tall = 1, width = 0.2 } = look;
    const { colors, ink, paper } = this.ask;
    const under = look.ground ?? this.tone.ground;
    const plate = look.plate || under === colors.second;
    const light = lightOf(plate ? paper : under) > 0.3;
    const logo = this.ask.logo[light ? "light" : "dark"];
    const wide = this.u * (logo ? Math.min(width, tall * logo.aspect) : width);
    if (!logo) {
      const face = this.face("body", 700, -0.02);
      const long = Math.max(0.01, this.ask.measure(this.ask.name, face));
      // One line, however long the name: a second would be cut off.
      const size = Math.max(
        leastOf(LEAST, this.u),
        Math.min(wide * 0.2, this.u * tall, (wide * 0.96) / long)
      );
      const room = Math.max(wide, size * long * 1.04);
      const back = { center: room / 2, left: 0, right: room }[align];
      this.lines(
        { width: room, x: at.x - back, y: at.foot - size * 1.2 },
        [this.ask.name],
        {
          align,
          color: lightOf(under) > 0.3 ? ink : paper,
          face,
          leading: 1.2,
          size,
        }
      );
      return;
    }
    const shift = { center: wide / 2, left: 0, right: wide }[align];
    const height = wide / logo.aspect;
    const box = { height, width: wide, x: at.x - shift, y: at.foot - height };
    if (plate) {
      // Never nearer the edge than its own logo, and never run off it.
      const pad = Math.min(height * 0.55, box.x - 2, this.h - at.foot - 2);
      const edge = Math.max(pad, height * 0.2);
      this.fill(
        {
          height: height + edge * 2,
          width: wide + edge * 2,
          x: box.x - edge,
          y: box.y - edge,
        },
        paper
      );
    }
    this.push(box, {
      config: { fit: "contain" },
      imageUrl: logo.url,
      kind: "reference",
      thumbUrl: logo.url,
    });
  }
}
