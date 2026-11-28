import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  BrandKitDoc,
  LogoEntry,
  TypefaceEntry,
} from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import { styleCss } from "../../../config/typeScale.js";
import { loadFontRef } from "../../theme/remoteFonts";
import { facesFor, familyFor } from "../typeScale/faces";
import { copyText, GuideSlotView, HubBlock } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import { readableOn } from "./guideTheme";
import { LogoConstruction } from "./LogoConstruction";
import { useLogoTone } from "./logoTone";

/** The Logo and Typography sections of the brand guide, as a brand hub. */

const ICON_WORD = /\bicon\b/i;
const SENTENCE_END = /(?<=[.!?])\s+/;
/** Text styles at or above this size are display sizes. */
const LARGE_STYLE_PX = 24;

const copySvg = async (logo: LogoEntry) => {
  try {
    const res = await fetch(logo.url);
    copyText(await res.text(), `${logo.label || "Logo"} SVG`);
  } catch {
    toast.error("Couldn't copy the logo.");
  }
};

function LogoCard({
  grounds,
  logo,
}: {
  grounds: { dark: string; light: string };
  logo: LogoEntry;
}) {
  const tone = useLogoTone(logo.label, logo.url);
  const ground = tone === "light" ? grounds.dark : grounds.light;
  const isSvg = logo.url.toLowerCase().includes(".svg");
  return (
    <figure className="hub-logo">
      <div className="hub-logo__ground" style={{ background: ground }}>
        <img alt={logo.label} height={120} src={logo.url} width={240} />
      </div>
      <figcaption className="hub-logo__meta">
        <span className="hub-logo__name">{logo.label || "Logo"}</span>
        <span className="hub-actions">
          {isSvg ? (
            <button
              className="guide-btn"
              onClick={() => void copySvg(logo)}
              type="button"
            >
              Copy SVG
            </button>
          ) : null}
          <a className="guide-btn" download href={logo.url}>
            <Download aria-hidden size={14} /> Download
          </a>
        </span>
      </figcaption>
    </figure>
  );
}

export function LogoHub({ doc }: { doc: BrandKitDoc }) {
  const colors = doc.palette.map((p) => p.value);
  const grounds = {
    dark: readableOn("#ffffff", colors),
    light: readableOn("#000000", colors),
  };
  const isIcon = (logo: LogoEntry) => ICON_WORD.test(logo.label);
  const primary =
    doc.logos.find((l) => !isIcon(l) && l.clearSpace > 0) ??
    doc.logos.find((l) => !isIcon(l)) ??
    doc.logos[0];
  return (
    <section className="guide-sec" id="logo">
      <GuideSectionHead
        intro="Every version of the mark, the space it keeps, and the mark at work."
        title="Logo"
      />
      {doc.logos.length === 0 ? (
        <p className="guide-empty">No logos in this kit yet.</p>
      ) : (
        <>
          <HubBlock label="Versions">
            <div className="hub-logos">
              {doc.logos.map((logo) => (
                <LogoCard grounds={grounds} key={logo.url} logo={logo} />
              ))}
            </div>
          </HubBlock>
          {primary ? (
            <HubBlock label="Clear space">
              <LogoConstruction grounds={grounds} logo={primary} />
            </HubBlock>
          ) : null}
        </>
      )}
      <HubBlock label="In use">
        <GuideSlotView doc={doc} slot="logo-in-use" />
      </HubBlock>
    </section>
  );
}

const SOURCE = {
  adobe: "Adobe Fonts",
  app: "App font",
  fontshare: "Fontshare",
  google: "Google Fonts",
} as const;

const GLYPHS = [
  ["Uppercase", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
  ["Lowercase", "abcdefghijklmnopqrstuvwxyz"],
  ["Numerals", "0123456789"],
  ["Punctuation", ".,:;!?‘’“”'\"()[]/-–—…&@#*"],
] as const;

const familyOf = (face: TypefaceEntry) =>
  `"${parseFontRef(face.ref)?.family ?? face.name}", var(--font-sans)`;

/** A line to type into, set in any of the kit's faces at any weight. */
function TypeTester({
  faces,
  sample,
}: {
  faces: TypefaceEntry[];
  sample: string;
}) {
  const [index, setIndex] = useState(0);
  const face = faces[index] ?? faces[0];
  const weights = face && face.weights.length > 0 ? face.weights : [400, 700];
  const [weight, setWeight] = useState<number | null>(null);
  const shown = weight && weights.includes(weight) ? weight : weights[0];
  if (!face) {
    return null;
  }
  return (
    <div className="hub-tester">
      <div className="hub-tester__bar">
        {faces.map((f, i) => (
          <button
            aria-pressed={i === index}
            className="hub-pill"
            key={f.name + f.role}
            onClick={() => setIndex(i)}
            type="button"
          >
            {f.name}
          </button>
        ))}
        <span className="hub-tester__gap" />
        {weights.map((w) => (
          <button
            aria-pressed={w === shown}
            className="hub-pill hub-pill--num"
            key={w}
            onClick={() => setWeight(w)}
            type="button"
          >
            {w}
          </button>
        ))}
      </div>
      <p
        className="hub-tester__line"
        contentEditable
        spellCheck={false}
        style={{ fontFamily: familyOf(face), fontWeight: shown }}
        suppressContentEditableWarning
      >
        {sample}
      </p>
    </div>
  );
}

export function TypeHub({ doc }: { doc: BrandKitDoc }) {
  useEffect(() => {
    for (const face of doc.typefaces) {
      loadFontRef(face.ref);
    }
  }, [doc.typefaces]);
  const faces = facesFor(doc.typefaces);
  const styles = doc.typeScale?.styles ?? [];
  // A headline for the type to speak: the brand's own, else a value's name.
  const sample =
    doc.guidelines.headlines[0] ?? doc.guidelines.values[0]?.name ?? "Aa";
  // Large styles take the headline's first sentence, so a display size reads
  // on one line; body sizes take the whole headline.
  const short = sample.split(SENTENCE_END)[0] ?? sample;
  const [glyphFace, setGlyphFace] = useState(0);
  const charFace = doc.typefaces[glyphFace] ?? doc.typefaces[0];
  return (
    <section className="guide-sec" id="type">
      <GuideSectionHead
        intro={doc.typefaces
          .map((f) => `${f.name}${f.role ? ` for ${f.role}` : ""}`)
          .join(". ")}
        title="Typography"
      />
      {doc.typefaces.length === 0 ? (
        <p className="guide-empty">No typefaces in this kit yet.</p>
      ) : (
        <>
          <HubBlock label="Try it">
            <TypeTester faces={doc.typefaces} sample={short} />
          </HubBlock>
          <HubBlock label="Typefaces">
            <ul className="hub-faces">
              {doc.typefaces.map((face) => {
                const ref = parseFontRef(face.ref);
                return (
                  <li className="hub-face" key={face.name + face.role}>
                    <span
                      className="hub-face__aa"
                      style={{ fontFamily: familyOf(face) }}
                    >
                      Aa
                    </span>
                    <span
                      className="hub-face__name"
                      style={{ fontFamily: familyOf(face) }}
                    >
                      {face.name}
                    </span>
                    <span className="hub-face__meta">
                      {face.role || "Typeface"} ·{" "}
                      {ref ? SOURCE[ref.source] : "Not loadable"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </HubBlock>
          {styles.length > 0 ? (
            <HubBlock label="Hierarchy">
              <table className="hub-roles">
                <tbody>
                  {styles.map((s) => {
                    const text = s.size >= LARGE_STYLE_PX ? short : sample;
                    return (
                      <tr key={s.name}>
                        <th scope="row">{s.name}</th>
                        <td
                          style={{
                            ...styleCss(s),
                            fontFamily: familyFor(faces, s.face),
                          }}
                        >
                          {text}
                        </td>
                        <td className="hub-roles__spec">
                          {s.size}px · {s.weight}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </HubBlock>
          ) : null}
          {charFace ? (
            <HubBlock label="Characters">
              <div className="hub-tester__bar hub-tester__bar--light">
                {doc.typefaces.map((f, i) => (
                  <button
                    aria-pressed={i === glyphFace}
                    className="hub-pill"
                    key={f.name + f.role}
                    onClick={() => setGlyphFace(i)}
                    type="button"
                  >
                    {f.name}
                  </button>
                ))}
              </div>
              {GLYPHS.map(([name, row]) => (
                <div className="hub-glyphs" key={name}>
                  <p className="hub-glyphs__name">{name}</p>
                  <div
                    className="hub-glyphs__grid"
                    style={{ fontFamily: familyOf(charFace) }}
                  >
                    {[...row].map((ch) => (
                      <button
                        className="hub-glyph"
                        key={ch}
                        onClick={() => copyText(ch)}
                        title={`Copy ${ch}`}
                        type="button"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </HubBlock>
          ) : null}
        </>
      )}
      <HubBlock label="In use">
        <GuideSlotView doc={doc} slot="type-in-use" />
      </HubBlock>
    </section>
  );
}
