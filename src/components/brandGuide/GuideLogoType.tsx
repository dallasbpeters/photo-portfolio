import { Download } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import type { BrandKitDoc, LogoEntry } from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import { styleCss } from "../../../config/typeScale.js";
import { loadFontRef } from "../../theme/remoteFonts";
import { facesFor, familyFor } from "../typeScale/faces";
import { useAnimatedSvg } from "./animatedSvg";
import { copyText, GuideSlotView, HubBlock } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import { CharacterSet, familyOf, TypeTester } from "./GuideTypeTools";
import { colorName, groupPalette, inkOn } from "./guideModel";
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
  const animated = useAnimatedSvg(logo.url);
  return (
    <figure className="hub-logo">
      <div className="hub-logo__ground" style={{ background: ground }}>
        {animated ? (
          // An <object>, so the mark's own script runs and it plays when it
          // comes into view. See animatedSvg.ts.
          <object
            aria-label={logo.label}
            className="hub-logo__motion"
            data={logo.url}
            type="image/svg+xml"
          >
            <img alt={logo.label} height={120} src={logo.url} width={240} />
          </object>
        ) : (
          <img alt={logo.label} height={120} src={logo.url} width={240} />
        )}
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

const ON_DARK = /dark|white|reverse|knock/i;
const MIN_SIZES = [1, 2, 4] as const;
const DEFAULT_MIN_PX = 24;

/** The logo made for a ground: a reversed one on a dark ground, else the main one. */
const logoFor = (logos: LogoEntry[], ground: string, main: LogoEntry) => {
  const wantsLight = inkOn(ground) === "light";
  const full = logos.filter((l) => !ICON_WORD.test(l.label));
  return full.find((l) => ON_DARK.test(l.label) === wantsLight) ?? main;
};

/** The main logo on the grounds the kit gives it: paper, ink, and its colours. */
function LogoGrounds({ doc, main }: { doc: BrandKitDoc; main: LogoEntry }) {
  const groups = groupPalette(doc.palette);
  const paper = groups.neutral.at(-1)?.value ?? "#ffffff";
  const ink = groups.neutral[0]?.value ?? "#000000";
  const grounds = [
    ...new Set([paper, ink, ...groups.brand.slice(0, 2).map((p) => p.value)]),
  ];
  return (
    <div className="hub-grounds">
      {grounds.map((ground) => {
        const logo = logoFor(doc.logos, ground, main);
        const entry = doc.palette.find((p) => p.value === ground);
        return (
          <figure className="hub-ground" key={ground}>
            <div className="hub-ground__field" style={{ background: ground }}>
              <img alt={logo.label} height={120} src={logo.url} width={240} />
            </div>
            <figcaption className="hub-ground__name">
              {entry ? colorName(entry) || ground : ground.toUpperCase()}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

/** The logo at its smallest allowed width, and at twice and four times that. */
function LogoSizes({ logo }: { logo: LogoEntry }) {
  const min = logo.minWidth || DEFAULT_MIN_PX;
  return (
    <div className="hub-sizes">
      {MIN_SIZES.map((n) => (
        <figure className="hub-size" key={n}>
          <img
            alt={logo.label}
            height={(min * n) / 2}
            src={logo.url}
            style={{ width: `${min * n}px` }}
            width={min * n}
          />
          <figcaption className="hub-size__px">
            {min * n}px{n === 1 ? " · smallest" : ""}
          </figcaption>
        </figure>
      ))}
    </div>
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
            <HubBlock label="On grounds">
              <LogoGrounds doc={doc} main={primary} />
            </HubBlock>
          ) : null}
          {primary ? (
            <HubBlock label="Minimum size">
              <LogoSizes logo={primary} />
            </HubBlock>
          ) : null}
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
          <HubBlock label="Characters">
            <CharacterSet faces={doc.typefaces} />
          </HubBlock>
        </>
      )}
      <HubBlock label="In use">
        <GuideSlotView doc={doc} slot="type-in-use" />
      </HubBlock>
    </section>
  );
}
