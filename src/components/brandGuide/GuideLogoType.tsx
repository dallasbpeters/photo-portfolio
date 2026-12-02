import { Download } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  rationaleCovers,
  rationaleFor,
} from "../../../config/brandGuidelines.js";
import type { BrandKitDoc, LogoEntry } from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import { styleCss } from "../../../config/typeScale.js";
import { loadFontRef } from "../../theme/remoteFonts";
import { facesFor, familyFor } from "../typeScale/faces";
import { useAnimatedSvg, useSeenOnce } from "./animatedSvg";
import { copyText, GuideSlotView, HubBlock, hasSlot } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import { CharacterSet, familyOf, TypeTester } from "./GuideTypeTools";
import { readableOn } from "./guideTheme";
import { LogoCompare } from "./LogoCompare";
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

/**
 * An animated logo, loaded only once half of it is on screen, so it plays
 * where it is seen. Until then a hidden picture of it keeps its place. An
 * <object>, so the logo's own script runs. See animatedSvg.ts.
 */
function MotionLogo({ label, url }: { label: string; url: string }) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(box);
  return (
    <div className="hub-logo__motion" ref={box}>
      {seen ? (
        <object
          aria-label={label}
          className="hub-logo__object"
          data={url}
          type="image/svg+xml"
        >
          <img alt={label} height={120} src={url} width={240} />
        </object>
      ) : (
        <img
          alt=""
          aria-hidden
          className="hub-logo__waiting"
          height={120}
          src={url}
          width={240}
        />
      )}
    </div>
  );
}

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
          <MotionLogo label={logo.label} url={logo.url} />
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

const MIN_SIZES = [1, 2, 4] as const;
/** The smallest a full logo is shown, when the kit gives no width of its own. */
const DEFAULT_MIN_PX = 96;
/** The smallest an icon is shown, when the kit gives no width of its own. */
const DEFAULT_ICON_MIN_PX = 32;
/** The width every logo was given on upload before there was a choice. */
const OLD_DEFAULT_MIN_PX = 24;
/** The logo on the grounds made for it on a canvas: four guide slots. */
const GROUND_SLOTS = [
  "logo-ground-1",
  "logo-ground-2",
  "logo-ground-3",
  "logo-ground-4",
] as const;

/**
 * The kit's smallest width for a logo. A width of 24px was put on every
 * logo at upload, chosen by nobody, so it counts as no width at all.
 */
const minWidthOf = (logo: LogoEntry) => {
  if (logo.minWidth > OLD_DEFAULT_MIN_PX) {
    return logo.minWidth;
  }
  return ICON_WORD.test(logo.label) ? DEFAULT_ICON_MIN_PX : DEFAULT_MIN_PX;
};

/** The logo at its smallest allowed width, and at twice and four times that. */
function LogoSizes({ logo }: { logo: LogoEntry }) {
  const min = minWidthOf(logo);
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
          {doc.logos.length > 1 ? (
            <HubBlock label="Side by side">
              <LogoCompare grounds={grounds} logos={doc.logos} />
            </HubBlock>
          ) : null}
          {primary && hasSlot(doc, ...GROUND_SLOTS) ? (
            <HubBlock label="On grounds">
              <div className="hub-grounds">
                {GROUND_SLOTS.map((slot) => (
                  <GuideSlotView
                    doc={doc}
                    key={slot}
                    ratio="4 / 3"
                    slot={slot}
                  />
                ))}
              </div>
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
      {hasSlot(doc, "logo-in-use") ? (
        <HubBlock label="In use">
          <GuideSlotView doc={doc} slot="logo-in-use" />
        </HubBlock>
      ) : null}
    </section>
  );
}

const SOURCE = {
  adobe: "Adobe Fonts",
  app: "App font",
  fontshare: "Fontshare",
  google: "Google Fonts",
  upload: "Uploaded",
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
  // Why these faces, from Write guidelines. The stance and the pairing only
  // while every face has its reason: a face added since makes them describe
  // a different set.
  const rationale = doc.guidelines.typography;
  const names = doc.typefaces.map((f) => f.name);
  const current = rationaleCovers(rationale, names);
  const written = names.some((n) => rationaleFor(rationale, n));
  return (
    <section className="guide-sec" id="type">
      <GuideSectionHead
        intro={
          current && rationale.approach
            ? rationale.approach
            : doc.typefaces
                .map((f) => `${f.name}${f.role ? ` for ${f.role}` : ""}`)
                .join(". ")
        }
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
                const reason = rationaleFor(rationale, face.name);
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
                    {reason ? (
                      <div className="hub-face__reason">
                        {reason.why ? (
                          <p className="hub-face__why">{reason.why}</p>
                        ) : null}
                        {reason.use ? (
                          <p className="hub-face__use">{reason.use}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {current ? null : (
              <p className="guide-empty">
                {written
                  ? "The faces changed since their reasons were written. Choose Write guidelines to bring them up to date."
                  : "No reasons for these faces yet. Choose Write guidelines to write them."}
              </p>
            )}
          </HubBlock>
          {current && rationale.pairing ? (
            <HubBlock label={names.length > 1 ? "Pairing" : "One family"}>
              <p className="hub-prose">{rationale.pairing}</p>
            </HubBlock>
          ) : null}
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
      {hasSlot(doc, "type-in-use") ? (
        <HubBlock label="In use">
          <GuideSlotView doc={doc} slot="type-in-use" />
        </HubBlock>
      ) : null}
    </section>
  );
}
