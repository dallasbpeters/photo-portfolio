import { Download, FileText } from "lucide-react";
import type { BrandKitDoc, PaletteEntry } from "../../../config/brandKit.js";
import { contrastRatio } from "../../../config/theme.js";
import { LOOKS } from "../../editor/presets";
import { useCollectionImages } from "../../hooks/useCollectionImages";
import { copyText, GuideSlotView, HubBlock } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import { colorName, groupPalette, valuesOf } from "./guideModel";
import { readableOn } from "./guideTheme";

/**
 * The Color, Imagery, In use and Downloads sections of the brand guide, as a
 * brand hub: colour as strips that copy on click, contrast pairs, palette
 * files; the photography as four placed examples; the brand at work; and
 * every file in one place.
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
    return { hex: valuesOf(p.value).hex, name: n > 1 ? `${base}-${n}` : base };
  });
};

const paletteCss = (brand: string, palette: PaletteEntry[]) =>
  `:root {\n${namedColors(palette)
    .map((c) => `  --${slug(brand)}-${c.name}: ${c.hex};`)
    .join("\n")}\n}\n`;

const paletteJson = (palette: PaletteEntry[]) =>
  `${JSON.stringify(
    Object.fromEntries(namedColors(palette).map((c) => [c.name, c.hex])),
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
        const { hex } = valuesOf(p.value);
        return (
          <button
            className="hub-swatch"
            key={p.value + p.name}
            onClick={() => copyText(hex)}
            style={{
              background: p.value,
              color: readableOn(
                p.value,
                palette.map((e) => e.value)
              ),
            }}
            title={`Copy ${hex}`}
            type="button"
          >
            <span className="hub-swatch__name">{colorName(p) || hex}</span>
            <span className="hub-swatch__hex">{hex}</span>
            {p.role ? <span className="hub-swatch__role">{p.role}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

const AAA = 7;
const AA = 4.5;
const LARGE = 3;
const levelOf = (ratio: number) => {
  if (ratio >= AAA) {
    return "AAA";
  }
  if (ratio >= AA) {
    return "AA";
  }
  return ratio >= LARGE ? "Large type only" : "Fails";
};

export function ColorHub({ brand, doc }: { brand: string; doc: BrandKitDoc }) {
  const groups = groupPalette(doc.palette);
  const core = [...groups.brand, ...groups.neutral];
  const colors = doc.palette.map((p) => p.value);
  // Each core colour as a ground, with the kit colour that reads best on it.
  const pairs = [...new Map(core.map((p) => [p.value, p])).values()]
    .map((ground) => {
      const ink = readableOn(ground.value, colors);
      const inkEntry = doc.palette.find((p) => p.value === ink);
      return {
        ground,
        ink,
        inkName: inkEntry ? colorName(inkEntry) : ink.toUpperCase(),
        ratio: contrastRatio(ground.value, ink),
      };
    })
    .slice(0, 8);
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
          <HubBlock label="Core">
            <Strip entries={core} palette={doc.palette} />
          </HubBlock>
          {groups.signal.length > 0 ? (
            <HubBlock label="State">
              <Strip entries={groups.signal} palette={doc.palette} />
            </HubBlock>
          ) : null}
          <HubBlock label="Contrast">
            <ul className="hub-pairs">
              {pairs.map((p) => (
                <li className="hub-pair" key={p.ground.value}>
                  <span
                    className="hub-pair__aa"
                    style={{ background: p.ground.value, color: p.ink }}
                  >
                    Aa
                  </span>
                  <span className="hub-pair__names">
                    {p.inkName} on {colorName(p.ground) || p.ground.value}
                  </span>
                  <span className="hub-pair__level">{levelOf(p.ratio)}</span>
                  <span className="hub-pair__ratio">
                    {p.ratio.toFixed(1)}:1
                  </span>
                </li>
              ))}
            </ul>
          </HubBlock>
          <HubBlock label="Files">
            <PaletteFiles brand={brand} doc={doc} />
          </HubBlock>
        </>
      )}
      <HubBlock label="In use">
        <GuideSlotView doc={doc} slot="color-in-use" />
      </HubBlock>
    </section>
  );
}

const PHOTO_SLOTS = [
  "imagery-1",
  "imagery-2",
  "imagery-3",
  "imagery-4",
] as const;

/** A 4:3 size hint for each photo; the inline style keeps its natural size. */
const PHOTO_WIDTH = 400;
const PHOTO_HEIGHT = 300;

function Photos({ urls, alts }: { alts?: string[]; urls: string[] }) {
  return (
    <div className="hub-photos">
      {urls.map((url, i) => (
        <img
          alt={alts?.[i] ?? ""}
          height={PHOTO_HEIGHT}
          key={url}
          loading="lazy"
          src={url}
          style={{ height: "auto", width: "auto" }}
          width={PHOTO_WIDTH}
        />
      ))}
    </div>
  );
}

export function ImageryHub({ doc }: { doc: BrandKitDoc }) {
  const { images: library } = useCollectionImages(doc.libraryCollectionId);
  const look = doc.look ? LOOKS.find((l) => l.id === doc.look?.id) : null;
  return (
    <section className="guide-sec" id="imagery">
      <GuideSectionHead
        intro={doc.guidelines.imagery || "What the brand's pictures show."}
        title="Imagery"
      />
      <HubBlock label="Examples">
        <div className="hub-slots-4">
          {PHOTO_SLOTS.map((slot) => (
            <GuideSlotView doc={doc} key={slot} ratio="4 / 3" slot={slot} />
          ))}
        </div>
      </HubBlock>
      {look ? (
        <HubBlock label="Grade">
          <p className="hub-prose">
            Photography is graded with {look.name} ({look.code}) at{" "}
            {Math.round((doc.look?.strength ?? 1) * 100)}%.
          </p>
        </HubBlock>
      ) : null}
      {doc.onBrand.length > 0 ? (
        <HubBlock label="This">
          <Photos urls={doc.onBrand} />
        </HubBlock>
      ) : null}
      {library.length > 0 ? (
        <HubBlock label="Library">
          <Photos
            alts={library.map((i) => i.alt ?? "")}
            urls={library.map((i) => i.url)}
          />
        </HubBlock>
      ) : null}
      {doc.offBrand.length > 0 ? (
        <HubBlock label="Avoid">
          <Photos urls={doc.offBrand} />
        </HubBlock>
      ) : null}
    </section>
  );
}

export function InUseHub({ doc }: { doc: BrandKitDoc }) {
  return (
    <section className="guide-sec" id="in-use">
      <GuideSectionHead
        intro="The foundations working together: the mark, the type, the colour and the pictures, at work."
        title="In use"
      />
      <div className="hub-in-use">
        <GuideSlotView doc={doc} slot="in-use-1" />
        <div className="hub-in-use__pair">
          <GuideSlotView doc={doc} ratio="4 / 5" slot="in-use-2" />
          <GuideSlotView doc={doc} ratio="4 / 5" slot="in-use-3" />
        </div>
      </div>
    </section>
  );
}

export function DownloadsHub({
  brand,
  doc,
  onDesignMd,
}: {
  brand: string;
  doc: BrandKitDoc;
  onDesignMd: () => void;
}) {
  return (
    <section className="guide-sec" id="downloads">
      <GuideSectionHead
        intro="Every logo, the palette and the brand as DESIGN.md, in one place."
        title="Downloads"
      />
      {doc.logos.length > 0 ? (
        <HubBlock label="Logos">
          <ul className="hub-list">
            {doc.logos.map((logo) => (
              <li className="hub-list__row" key={logo.url}>
                <span>{logo.label || "Logo"}</span>
                <a className="guide-btn" download href={logo.url}>
                  <Download aria-hidden size={14} /> Download
                </a>
              </li>
            ))}
          </ul>
        </HubBlock>
      ) : null}
      {doc.palette.length > 0 ? (
        <HubBlock label="Palette">
          <PaletteFiles brand={brand} doc={doc} />
        </HubBlock>
      ) : null}
      <HubBlock label="For agents">
        <ul className="hub-list">
          <li className="hub-list__row">
            <span>
              DESIGN.md: the whole brand, for coding and design agents.
            </span>
            <button className="guide-btn" onClick={onDesignMd} type="button">
              <FileText aria-hidden size={14} /> DESIGN.md
            </button>
          </li>
        </ul>
      </HubBlock>
    </section>
  );
}
