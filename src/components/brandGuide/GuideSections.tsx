import { Check, Copy, Download } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  BrandKitDoc,
  LogoEntry,
  PaletteEntry,
  TypefaceEntry,
} from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import { styleCss } from "../../../config/typeScale.js";
import { LOOKS } from "../../editor/presets";
import { useCollectionImages } from "../../hooks/useCollectionImages";
import { loadFontRef } from "../../theme/remoteFonts";
import { facesFor, familyFor } from "../typeScale/faces";
import { colorName, inkOn, valuesOf } from "./guideModel";
import { readableOn } from "./guideTheme";
import { LogoConstruction } from "./LogoConstruction";
import { useLogoTone } from "./logoTone";

/** The sections of a brand guide, each a function of the kit's document. */

function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="guide-copy"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setCopied(true);
        toast.success(`${value} copied`);
        setTimeout(() => setCopied(false), 1200);
      }}
      title={`Copy ${label}`}
      type="button"
    >
      <span className="guide-copy__label">{label}</span>
      <span className="guide-copy__value">{value}</span>
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

function ColorCard({
  entry,
  palette,
}: {
  entry: PaletteEntry;
  palette: PaletteEntry[];
}) {
  const v = valuesOf(entry.value);
  return (
    <article
      className="guide-color"
      style={{
        background: entry.value,
        ["--on" as string]: readableOn(
          entry.value,
          palette.map((p) => p.value)
        ),
      }}
    >
      <header className="guide-color__head">
        <h3 className="guide-color__name">{colorName(entry) || v.hex}</h3>
        {entry.role ? (
          <span className="guide-color__role">{entry.role}</span>
        ) : null}
      </header>
      <div className="guide-color__values">
        <CopyValue label="HEX" value={v.hex} />
        <CopyValue label="OKLCH" value={v.oklch} />
      </div>
    </article>
  );
}

export function ColorSection({ doc }: { doc: BrandKitDoc }) {
  if (doc.palette.length === 0) {
    return <p className="guide-empty">No colors in this kit yet.</p>;
  }
  return (
    <div className="guide-colors">
      {doc.palette.map((entry) => (
        <ColorCard
          entry={entry}
          key={entry.value + entry.name}
          palette={doc.palette}
        />
      ))}
    </div>
  );
}

const SOURCE = {
  adobe: "Adobe Fonts",
  app: "App font",
  fontshare: "Fontshare",
  google: "Google Fonts",
} as const;

const SAMPLE = "Sphinx of black quartz, judge my vow.";
const SAMPLE_FOR = { body: SAMPLE, headline: "The quick brown fox" } as const;
/** The character set shown under each typeface's sample, one row per line. */
const GLYPHS = [
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "abcdefghijklmnopqrstuvwxyz",
  "0123456789 &@#%?!.,:;()",
] as const;

function Typeface({ face }: { face: TypefaceEntry }) {
  const ref = parseFontRef(face.ref);
  useEffect(() => {
    loadFontRef(face.ref);
  }, [face.ref]);
  const family = `"${ref?.family ?? face.name}", var(--font-sans)`;
  const weights = face.weights.length > 0 ? face.weights : [400, 700];
  return (
    <article className="guide-type">
      <div className="guide-type__specimen" style={{ fontFamily: family }}>
        Aa
      </div>
      <div className="guide-type__body">
        <header className="guide-type__head">
          <h3 style={{ fontFamily: family }}>{face.name}</h3>
          <span>
            {face.role || "Typeface"}
            {" · "}
            {ref ? SOURCE[ref.source] : "Not loadable"}
          </span>
        </header>
        <p className="guide-type__sample" style={{ fontFamily: family }}>
          {SAMPLE}
        </p>
        <div className="guide-type__glyphs" style={{ fontFamily: family }}>
          {GLYPHS.map((row) => (
            <span key={row}>{row}</span>
          ))}
        </div>
        <div className="guide-type__weights">
          {weights.map((w) => (
            <span key={w} style={{ fontFamily: family, fontWeight: w }}>
              <strong>Ag</strong>
              <small>{w}</small>
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}

const SENTENCE_END = /(?<=[.!?])\s+|\n+/;
const WHITESPACE = /\s+/;
const SHORT_PHRASE_WORDS = 6;
const ICON_WORD = /\bicon\b/i;

/** The brand's own words from its voice, split into short and long phrases. */
function brandPhrases(doc: BrandKitDoc): { long: string[]; short: string[] } {
  const sentences = doc.voice
    .split(SENTENCE_END)
    .map((s) => s.trim())
    .filter(Boolean);
  const short: string[] = [];
  const long: string[] = [];
  for (const sentence of sentences) {
    const words = sentence.split(WHITESPACE).length;
    (words <= SHORT_PHRASE_WORDS ? short : long).push(sentence);
  }
  return { long, short };
}

/** The kit's type scale, each style set in its face. */
function TypeScaleRows({ doc }: { doc: BrandKitDoc }) {
  const faces = facesFor(doc.typefaces);
  const styles = doc.typeScale?.styles ?? [];
  if (styles.length === 0) {
    return null;
  }
  const phrases = brandPhrases(doc);
  return (
    <div className="guide-scale">
      {styles.map((s, i) => {
        // Big styles take a short brand phrase, body styles a longer one; the
        // generic sample only when the brand has written neither.
        const pool = s.face === "headline" ? phrases.short : phrases.long;
        const sample =
          pool.length > 0 ? pool[i % pool.length] : SAMPLE_FOR[s.face];
        return (
          <div className="guide-scale__row" key={s.name}>
            <div className="guide-scale__spec">
              <strong>{s.name}</strong>
              <span>
                {s.size}px / {s.lineHeight} · {s.weight}
                {s.tracking ? ` · ${s.tracking}em` : ""}
              </span>
            </div>
            <p
              className="guide-scale__sample"
              style={{ ...styleCss(s), fontFamily: familyFor(faces, s.face) }}
            >
              {sample}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function TypeSection({ doc }: { doc: BrandKitDoc }) {
  if (doc.typefaces.length === 0 && !doc.typeScale) {
    return <p className="guide-empty">No typefaces in this kit yet.</p>;
  }
  return (
    <>
      <div className="guide-types">
        {doc.typefaces.map((face) => (
          <Typeface face={face} key={face.name + face.role} />
        ))}
      </div>
      <TypeScaleRows doc={doc} />
    </>
  );
}

function Logo({ logo, ground }: { ground: string; logo: LogoEntry }) {
  return (
    <figure
      className={`guide-logo guide-logo--${inkOn(ground)}`}
      style={{ background: ground }}
    >
      {/* The mark at a fixed share of the tile, its clear space drawn as
          padding in the same units, so 50% clear space reads as half the
          mark's width on every side. */}
      <div
        className="guide-logo__clear"
        style={{ ["--clear" as string]: logo.clearSpace }}
      >
        <img alt={logo.label} height={120} src={logo.url} width={240} />
      </div>
    </figure>
  );
}

/** One logo, on the ground its own ink was made for. */
function ToneLogo({
  grounds,
  logo,
}: {
  grounds: { dark: string; light: string };
  logo: LogoEntry;
}) {
  const tone = useLogoTone(logo.label, logo.url);
  return (
    <Logo
      ground={tone === "light" ? grounds.dark : grounds.light}
      logo={logo}
    />
  );
}

export function LogoSection({ doc }: { doc: BrandKitDoc }) {
  if (doc.logos.length === 0) {
    return <p className="guide-empty">No logos in this kit yet.</p>;
  }
  const colors = doc.palette.map((entry) => entry.value);
  const grounds = {
    dark: readableOn("#ffffff", colors),
    light: readableOn("#000000", colors),
  };
  // The main logo leads the construction, not an icon: the first full logo
  // (its label does not say "icon") that has clear space set, then any full
  // logo, then anything with clear space, and only then the first of all.
  const isIcon = (logo: LogoEntry) => ICON_WORD.test(logo.label);
  const primary =
    doc.logos.find((logo) => !isIcon(logo) && logo.clearSpace > 0) ??
    doc.logos.find((logo) => !isIcon(logo)) ??
    doc.logos.find((logo) => logo.clearSpace > 0) ??
    doc.logos[0];
  return (
    <>
      {primary ? <LogoConstruction grounds={grounds} logo={primary} /> : null}
      <div className="guide-logos">
        {doc.logos.map((logo) => (
          <article className="guide-logos__entry" key={logo.url}>
            <ToneLogo grounds={grounds} logo={logo} />
            <footer className="guide-logos__meta">
              <strong>{logo.label || "Logo"}</strong>
              {logo.minWidth ? <span>Min width {logo.minWidth}px</span> : null}
              {logo.clearSpace ? (
                <span>
                  Clear space {Math.round(logo.clearSpace * 100)}% of height
                </span>
              ) : null}
              <a className="guide-download" download href={logo.url}>
                <Download size={12} /> Download
              </a>
            </footer>
            {logo.rules ? (
              <p className="guide-logos__rules">{logo.rules}</p>
            ) : null}
          </article>
        ))}
      </div>
    </>
  );
}

export function ImagerySection({ doc }: { doc: BrandKitDoc }) {
  const { images: library } = useCollectionImages(doc.libraryCollectionId);
  // The written brief for photography (Write guidelines) leads the section.
  const brief = doc.guidelines.imagery ? (
    <p className="guide-lede guide-imagery__brief">{doc.guidelines.imagery}</p>
  ) : null;
  if (
    doc.onBrand.length === 0 &&
    doc.offBrand.length === 0 &&
    library.length === 0
  ) {
    return (
      brief ?? (
        <p className="guide-empty">No imagery examples in this kit yet.</p>
      )
    );
  }
  const look = doc.look ? LOOKS.find((l) => l.id === doc.look?.id) : null;
  return (
    <>
      {brief}
      {look ? (
        <p className="guide-lede">
          Photography is graded with <strong>{look.name}</strong> ({look.code})
          at {Math.round((doc.look?.strength ?? 1) * 100)}%.
        </p>
      ) : null}
      {doc.onBrand.length > 0 ? (
        <>
          <h3 className="guide-subhead">This</h3>
          <div className="guide-images">
            {doc.onBrand.map((url) => (
              <img
                alt=""
                height={300}
                key={url}
                loading="lazy"
                src={url}
                width={300}
              />
            ))}
          </div>
        </>
      ) : null}
      {library.length > 0 ? (
        <>
          <h3 className="guide-subhead">Library</h3>
          <div className="guide-images">
            {library.map((item) => (
              <img
                alt={item.alt ?? ""}
                height={item.height ?? undefined}
                key={item.id}
                loading="lazy"
                src={item.url}
                width={item.width ?? undefined}
              />
            ))}
          </div>
        </>
      ) : null}
      {doc.offBrand.length > 0 ? (
        <>
          <h3 className="guide-subhead">Not this</h3>
          <div className="guide-images guide-images--off">
            {doc.offBrand.map((url) => (
              <img
                alt=""
                height={300}
                key={url}
                loading="lazy"
                src={url}
                width={300}
              />
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}

export function ReferenceSection({ doc }: { doc: BrandKitDoc }) {
  if (doc.references.length === 0) {
    return (
      <p className="guide-empty">
        No references yet. Add decisions and feedback in the kit.
      </p>
    );
  }
  return (
    <ol className="guide-refs">
      {doc.references.map((ref) => (
        <li key={ref.id}>
          <time>{ref.date}</time>
          <div>
            <h3>{ref.title || "Untitled"}</h3>
            <p>{ref.body}</p>
            {ref.source ? <small>{ref.source}</small> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
