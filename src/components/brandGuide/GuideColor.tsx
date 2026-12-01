import { Download } from "lucide-react";
import { type CSSProperties, useState } from "react";
import type { BrandKitDoc, PaletteEntry } from "../../../config/brandKit.js";
import { contrastRatio } from "../../../config/theme.js";
import {
  formatOklch,
  hexToOklch,
  oklchToHex,
  toSrgbGamut,
} from "../../lib/oklch";
import { copyText, GuideSlotView, HubBlock, hasSlot } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import { colorName, groupPalette, valuesOf } from "./guideModel";
import { readableOn } from "./guideTheme";
import "./GuideColor.css";

/**
 * The Color section of the brand guide, as a brand hub: each brand colour as
 * a ramp from 100 to 900 with the kit's own value marked, the named palette
 * as strips, the whole palette on one spectrum, a contrast showcase whose
 * pair can be switched, and the palette as files. Every value copies.
 */

const NOT_SLUG = /[^a-z0-9]+/g;
const EDGES = /^-|-$/g;
const slug = (s: string) =>
  s.toLowerCase().replace(NOT_SLUG, "-").replace(EDGES, "");

/** One name per colour, made unique: two "Muted Ink" become muted-ink, muted-ink-2. */
const namedColors = (palette: PaletteEntry[]) => {
  const seen = new Map<string, number>();
  return palette.map((p) => {
    const base = slug(colorName(p) || p.role || "color") || "color";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const { hex, oklch } = valuesOf(p.value);
    return { hex, name: n > 1 ? `${base}-${n}` : base, oklch: oklch || hex };
  });
};

const paletteCss = (brand: string, palette: PaletteEntry[]) =>
  `:root {\n${namedColors(palette)
    .map((c) => `  --${slug(brand)}-${c.name}: ${c.oklch};`)
    .join("\n")}\n}\n`;

const paletteJson = (palette: PaletteEntry[]) =>
  `${JSON.stringify(
    Object.fromEntries(namedColors(palette).map((c) => [c.name, c.oklch])),
    null,
    2
  )}\n`;

const SWATCH = 120;
const paletteSvg = (palette: PaletteEntry[]) => {
  const colors = namedColors(palette);
  const rects = colors
    .map(
      (c, i) =>
        `<rect x="${i * SWATCH}" width="${SWATCH}" height="${SWATCH}" fill="${c.hex}"><title>${c.name} ${c.hex}</title></rect>`
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${colors.length * SWATCH}" height="${SWATCH}">${rects}</svg>\n`;
};

const save = (text: string, name: string, type: string) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

/** The palette files, for the Color section and for Downloads. */
export function PaletteFiles({
  brand,
  doc,
}: {
  brand: string;
  doc: BrandKitDoc;
}) {
  const css = paletteCss(brand, doc.palette);
  const json = paletteJson(doc.palette);
  return (
    <div className="hub-files">
      <div className="hub-file">
        <pre className="hub-file__preview">{css}</pre>
        <p className="hub-file__name">CSS variables</p>
        <p className="hub-file__about">Every colour as a custom property.</p>
        <span className="hub-actions">
          <button
            className="guide-btn"
            onClick={() => copyText(css, "CSS")}
            type="button"
          >
            Copy
          </button>
          <button
            className="guide-btn"
            onClick={() => save(css, `${slug(brand)}-palette.css`, "text/css")}
            type="button"
          >
            <Download aria-hidden size={14} /> CSS
          </button>
        </span>
      </div>
      <div className="hub-file">
        <pre className="hub-file__preview">{json}</pre>
        <p className="hub-file__name">JSON</p>
        <p className="hub-file__about">The palette as structured data.</p>
        <span className="hub-actions">
          <button
            className="guide-btn"
            onClick={() =>
              save(json, `${slug(brand)}-palette.json`, "application/json")
            }
            type="button"
          >
            <Download aria-hidden size={14} /> JSON
          </button>
        </span>
      </div>
      <div className="hub-file">
        <div className="hub-file__preview hub-file__preview--swatches">
          {doc.palette.map((p) => (
            <span key={p.value + p.name} style={{ background: p.value }} />
          ))}
        </div>
        <p className="hub-file__name">Swatches</p>
        <p className="hub-file__about">
          SVG swatches for a deck or a design file.
        </p>
        <span className="hub-actions">
          <button
            className="guide-btn"
            onClick={() =>
              save(
                paletteSvg(doc.palette),
                `${slug(brand)}-swatches.svg`,
                "image/svg+xml"
              )
            }
            type="button"
          >
            <Download aria-hidden size={14} /> SVG
          </button>
        </span>
      </div>
    </div>
  );
}

/** Lightness of each ramp step, 100 to 900, in OKLCH. */
const RAMP_L = [0.97, 0.91, 0.82, 0.71, 0.6, 0.49, 0.39, 0.29, 0.2] as const;
const RAMP_STEP = 100;

interface RampStep {
  hex: string;
  /** What the guide shows and copies: the step in OKLCH. */
  oklch: string;
  /** The kit's own value, placed at the step nearest its lightness. */
  own: boolean;
  step: number;
}

/** A colour as nine steps from light to dark, its own value kept exact. */
export const rampOf = (hex: string): RampStep[] => {
  const base = hexToOklch(hex);
  if (!base) {
    return [];
  }
  let nearest = 0;
  for (const [i, l] of RAMP_L.entries()) {
    if (Math.abs(l - base.l) < Math.abs((RAMP_L[nearest] ?? 0) - base.l)) {
      nearest = i;
    }
  }
  return RAMP_L.map((l, i) => ({
    hex:
      i === nearest
        ? valuesOf(hex).hex
        : oklchToHex({ ...base, a: 1, l }).toUpperCase(),
    oklch:
      i === nearest
        ? valuesOf(hex).oklch
        : formatOklch(toSrgbGamut({ ...base, a: 1, l })),
    own: i === nearest,
    step: (i + 1) * RAMP_STEP,
  }));
};

function Ramp({ entry }: { entry: PaletteEntry }) {
  const steps = rampOf(entry.value);
  const name = colorName(entry) || valuesOf(entry.value).hex;
  return (
    <div className="hub-ramp">
      <p className="hub-ramp__name">{name}</p>
      <div className="hub-ramp__steps">
        {steps.map((s) => (
          <button
            className="hub-ramp__step"
            key={s.step}
            onClick={() => copyText(s.oklch, `${name} ${s.step}`)}
            style={{
              background: s.hex,
              color:
                contrastRatio(s.hex, "#ffffff") > 4.5 ? "#ffffff" : "#000000",
            }}
            title={`Copy ${s.oklch}`}
            type="button"
          >
            <span className="hub-ramp__num">
              {s.step}
              {s.own ? <span className="hub-ramp__own"> · kit</span> : null}
            </span>
            <span className="hub-ramp__hex">{s.oklch}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Strip({
  entries,
  palette,
}: {
  entries: PaletteEntry[];
  palette: PaletteEntry[];
}) {
  return (
    <div className="hub-strip">
      {entries.map((p) => {
        const { hex, oklch } = valuesOf(p.value);
        return (
          <button
            className="hub-swatch"
            key={p.value + p.name}
            onClick={() => copyText(oklch || hex)}
            style={{
              background: p.value,
              color: readableOn(
                p.value,
                palette.map((e) => e.value)
              ),
            }}
            title={`Copy ${oklch || hex}`}
            type="button"
          >
            <span className="hub-swatch__name">{colorName(p) || hex}</span>
            <span className="hub-swatch__hex">{oklch || hex}</span>
            {p.role ? <span className="hub-swatch__role">{p.role}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Below this chroma a colour reads as a neutral, and has no hue to place. */
const NEUTRAL_CHROMA = 0.03;
const SYSTEM_W = 720;
const SYSTEM_H = 260;
const NEUTRAL_X = 40;
const HUE_X0 = 110;
const DOT = 26;
const FULL_TURN = 360;

/** The whole palette on one field: hue across, lightness up. */
function PaletteSystem({ palette }: { palette: PaletteEntry[] }) {
  const placed = palette.flatMap((p) => {
    const o = hexToOklch(p.value);
    if (!o) {
      return [];
    }
    const x =
      o.c < NEUTRAL_CHROMA
        ? NEUTRAL_X
        : HUE_X0 + (o.h / FULL_TURN) * (SYSTEM_W - HUE_X0 - DOT);
    const y = (1 - o.l) * (SYSTEM_H - DOT);
    return [{ name: colorName(p) || p.value, value: p.value, x, y }];
  });
  return (
    <figure className="hub-system">
      <svg
        aria-label="The palette by hue and lightness"
        className="hub-system__field"
        role="img"
        viewBox={`0 0 ${SYSTEM_W} ${SYSTEM_H}`}
      >
        <line
          className="hub-system__axis"
          x1={HUE_X0 - 20}
          x2={HUE_X0 - 20}
          y1={0}
          y2={SYSTEM_H}
        />
        {placed.map((p) => (
          <rect
            className="hub-system__dot"
            fill={p.value}
            height={DOT}
            key={p.value + p.name}
            rx={4}
            width={DOT}
            x={p.x}
            y={p.y}
          >
            <title>{p.name}</title>
          </rect>
        ))}
      </svg>
      <figcaption className="hub-system__key">
        <span>Neutrals</span>
        <span>Hue, around the wheel →</span>
        <span>Light at the top, dark below</span>
      </figcaption>
    </figure>
  );
}

const AAA = 7;
const AA = 4.5;
const LARGE = 3;

const verdict = (ratio: number, need: number, best: number) => {
  if (ratio >= best) {
    return "Approved · WCAG AAA";
  }
  return ratio >= need ? "Approved · WCAG AA" : "Not approved";
};

interface Pair {
  ground: string;
  groundName: string;
  ink: string;
  inkName: string;
  ratio: number;
}

/** Each core colour as a ground, with the kit colour that reads best on it. */
const pairsOf = (core: PaletteEntry[], palette: PaletteEntry[]): Pair[] => {
  const colors = palette.map((p) => p.value);
  const nameOf = (hex: string) => {
    const e = palette.find((p) => p.value === hex);
    return e ? colorName(e) || hex.toUpperCase() : hex.toUpperCase();
  };
  return [...new Set(core.map((p) => p.value))]
    .map((ground) => {
      const ink = readableOn(ground, colors);
      return {
        ground,
        groundName: nameOf(ground),
        ink,
        inkName: nameOf(ink),
        ratio: contrastRatio(ground, ink),
      };
    })
    .sort((a, b) => b.ratio - a.ratio);
};

function ContrastShowcase({ doc, pairs }: { doc: BrandKitDoc; pairs: Pair[] }) {
  const [index, setIndex] = useState(0);
  const pair = pairs[index] ?? pairs[0];
  if (!pair) {
    return null;
  }
  const g = doc.guidelines;
  const statement = g.headlines[0] ?? g.values[0]?.name ?? "Aa";
  const css = `color: ${valuesOf(pair.ink).oklch};\nbackground: ${valuesOf(pair.ground).oklch};`;
  return (
    <div className="hub-contrast">
      <div
        className="hub-contrast__panel"
        style={{ background: pair.ground, color: pair.ink } as CSSProperties}
      >
        <p className="hub-contrast__statement">{statement}</p>
        {g.positioning ? (
          <p className="hub-contrast__body">{g.positioning}</p>
        ) : null}
        <p className="hub-contrast__ratio">
          {pair.ratio.toFixed(1)}
          <span>:1</span>
        </p>
      </div>
      <div className="hub-contrast__side">
        <ul className="hub-contrast__pairs">
          {pairs.map((p, i) => (
            <li key={p.ground}>
              <button
                aria-pressed={i === index}
                className="hub-pair"
                onClick={() => setIndex(i)}
                type="button"
              >
                <span
                  className="hub-pair__aa"
                  style={{ background: p.ground, color: p.ink }}
                >
                  Aa
                </span>
                <span className="hub-pair__names">
                  {p.inkName} on {p.groundName}
                  {p.ratio < AA ? (
                    <small className="hub-pair__note">Large type only</small>
                  ) : null}
                </span>
                <span className="hub-pair__ratio">{p.ratio.toFixed(1)}:1</span>
              </button>
            </li>
          ))}
        </ul>
        <dl className="hub-verdicts">
          <div className="hub-verdict">
            <dt>Body text</dt>
            <dd>{verdict(pair.ratio, AA, AAA)}</dd>
          </div>
          <div className="hub-verdict">
            <dt>Large text</dt>
            <dd>{verdict(pair.ratio, LARGE, AA)}</dd>
          </div>
        </dl>
        <button
          className="guide-btn"
          onClick={() => copyText(css, "CSS")}
          type="button"
        >
          Copy CSS
        </button>
      </div>
    </div>
  );
}

export function ColorHub({ brand, doc }: { brand: string; doc: BrandKitDoc }) {
  const groups = groupPalette(doc.palette);
  const core = [...groups.brand, ...groups.neutral];
  const pairs = pairsOf(core, doc.palette);
  return (
    <section className="guide-sec" id="color">
      <GuideSectionHead
        intro="Colour means something here. Click any colour to copy its value."
        title="Color"
      />
      {doc.palette.length === 0 ? (
        <p className="guide-empty">No colors in this kit yet.</p>
      ) : (
        <>
          {groups.brand.length > 0 ? (
            <HubBlock label="Ramps">
              <div className="hub-ramps">
                {groups.brand.map((entry) => (
                  <Ramp entry={entry} key={entry.value + entry.name} />
                ))}
              </div>
            </HubBlock>
          ) : null}
          <HubBlock label="Core">
            <Strip entries={core} palette={doc.palette} />
          </HubBlock>
          {groups.signal.length > 0 ? (
            <HubBlock label="State">
              <Strip entries={groups.signal} palette={doc.palette} />
            </HubBlock>
          ) : null}
          <HubBlock label="System">
            <PaletteSystem palette={doc.palette} />
          </HubBlock>
          <HubBlock label="Contrast">
            <ContrastShowcase doc={doc} pairs={pairs} />
          </HubBlock>
          <HubBlock label="Files">
            <PaletteFiles brand={brand} doc={doc} />
          </HubBlock>
        </>
      )}
      {hasSlot(doc, "color-in-use") ? (
        <HubBlock label="In use">
          <GuideSlotView doc={doc} slot="color-in-use" />
        </HubBlock>
      ) : null}
    </section>
  );
}
