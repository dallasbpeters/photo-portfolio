import type { CSSProperties, ReactNode } from "react";
import type { BrandGuidelines } from "../../../config/brandGuidelines.js";
import "./GuideBrandAnalysis.css";

/**
 * The brand's deep analysis, laid out as a brand book is: a run of pages,
 * one idea to a page, each with its section and number along the top. An
 * opener in the brand's own colour with the contents, the audience as one
 * large sentence, the positioning claim on a dark field, the story beside a
 * photo, a page per value, personality as poles, the voice as headlines it
 * would write and lines it would and wouldn't, and the imagery beside the
 * brand's own pictures. Colour and type are left to the guide's own sections.
 */

const pad = (n: number): string => String(n).padStart(2, "0");

const SENTENCE_END = /(?<=[.!?])\s+/;

/** The first sentence, set large; the rest is set beside it. */
const lead = (text: string): string => text.split(SENTENCE_END)[0] ?? text;
const rest = (text: string): string =>
  text.split(SENTENCE_END).slice(1).join(" ");

/** A class and its "--long" modifier, for words past `limit` characters. */
const sized = (base: string, text: string, limit: number): string =>
  text.length > limit ? `${base} ${base}--long` : base;

/** As many sample headlines as one page holds at a size worth setting. */
const MAX_HEADLINES = 4;

type Ground = "accent" | "ink" | "paper" | "surface";

interface Spread {
  body: ReactNode;
  ground: Ground;
  key: string;
  /** The section's name in the contents and along the top of its pages. */
  section: string;
}

function Page({
  children,
  ground,
  number,
  section,
}: {
  children: ReactNode;
  ground: Ground;
  number: number;
  section: string;
}) {
  return (
    <section className={`ba-page ba-page--${ground}`}>
      <header className="ba-page__top">
        <span>{section}</span>
        <span className="ba-page__num">{pad(number)}</span>
      </header>
      <div className="ba-page__body">{children}</div>
    </section>
  );
}

/**
 * A photo of the brand's own, or, where there is none, the brand's colour
 * with a mark set large on it: a number, or a line pulled from the page.
 */
function Picture({ mark, src }: { mark?: string; src: string | undefined }) {
  if (src) {
    return (
      <img
        alt=""
        className="ba-picture"
        height={900}
        loading="lazy"
        src={src}
        width={800}
      />
    );
  }
  return (
    <span aria-hidden className="ba-picture ba-picture--field">
      {mark ? (
        <span
          className={
            mark.length > 3 ? "ba-picture__quote" : "ba-picture__numeral"
          }
        >
          {mark}
        </span>
      ) : null}
    </span>
  );
}

/** One sentence set large, the rest of the words beside it. */
function Statement({ label, text }: { label: string; text: string }) {
  return (
    <div className="ba-statement">
      <h3 className="ba-label">{label}</h3>
      <div className="ba-statement__words">
        <p className={sized("ba-lede", lead(text), 140)}>{lead(text)}</p>
        {rest(text) ? <p className="ba-body">{rest(text)}</p> : null}
      </div>
    </div>
  );
}

const valuePages = (g: BrandGuidelines, photos: string[]): Spread[] =>
  g.values.map((v, i) => ({
    body: (
      <div className={i % 2 ? "ba-value ba-value--flip" : "ba-value"}>
        <Picture
          mark={pad(i + 1)}
          src={photos[(i + 1) % Math.max(1, photos.length)]}
        />
        <div className="ba-value__text">
          <span className="ba-value__count">
            {pad(i + 1)} / {pad(g.values.length)}
          </span>
          <h4 className="ba-value__name">{v.name}</h4>
          <p className={sized("ba-body", v.why, 260)}>{v.why}</p>
        </div>
      </div>
    ),
    ground: i % 2 ? "surface" : "paper",
    key: `value-${v.name}`,
    section: "Values",
  }));

const voicePages = (g: BrandGuidelines): Spread[] => {
  const pages: Spread[] = [];
  if (g.headlines.length > 0) {
    pages.push({
      body: (
        <div className="ba-sound">
          <h3 className="ba-title">How it sounds</h3>
          <ul className="ba-headlines">
            {g.headlines.slice(0, MAX_HEADLINES).map((h) => (
              <li className="ba-headline" key={h}>
                {h}
              </li>
            ))}
          </ul>
        </div>
      ),
      ground: "paper",
      key: "headlines",
      section: "Voice",
    });
  }
  if (g.voice.length > 0) {
    pages.push({
      body: (
        <div className="ba-voice">
          <div className="ba-voice__head">
            <span />
            <span>Say</span>
            <span>Not</span>
          </div>
          {g.voice.map((p) => (
            <div className="ba-voice__row" key={p.principle}>
              <h4 className="ba-voice__principle">{p.principle}</h4>
              <p className="ba-voice__do">{p.onBrand}</p>
              <p className="ba-voice__dont">{p.offBrand}</p>
            </div>
          ))}
        </div>
      ),
      ground: "surface",
      key: "voice",
      section: "Voice",
    });
  }
  return pages;
};

const spreadsOf = (g: BrandGuidelines, photos: string[]): Spread[] => {
  const pages: Spread[] = [];
  if (g.audience) {
    pages.push({
      body: <Statement label="Who it's for" text={g.audience} />,
      ground: "paper",
      key: "audience",
      section: "Audience",
    });
  }
  if (g.positioning) {
    pages.push({
      body: (
        <div className="ba-claim">
          <p className={sized("ba-claim__text", g.positioning, 80)}>
            {g.positioning}
          </p>
          {g.not ? (
            <p className="ba-claim__not">
              <span className="ba-label">Not</span>
              {g.not}
            </p>
          ) : null}
        </div>
      ),
      ground: "ink",
      key: "positioning",
      section: "Positioning",
    });
  }
  if (g.story) {
    pages.push({
      body: (
        <div className="ba-split">
          <Picture mark={`“${lead(g.story)}”`} src={photos[0]} />
          <div className="ba-split__text">
            <h3 className="ba-title">The story</h3>
            <p className={sized("ba-body", g.story, 420)}>{g.story}</p>
          </div>
        </div>
      ),
      ground: "surface",
      key: "story",
      section: "Story",
    });
  }
  pages.push(...valuePages(g, photos));
  if (g.personality.length > 0) {
    pages.push({
      body: (
        <div className="ba-traits">
          <h3 className="ba-label">Where the brand sits</h3>
          {g.personality.map((t) => (
            <div className="ba-trait" key={`${t.from}-${t.to}`}>
              <span
                className={
                  t.at < 0.5
                    ? "ba-trait__pole ba-trait__pole--near"
                    : "ba-trait__pole"
                }
              >
                {t.from}
              </span>
              <span className="ba-trait__track">
                <span
                  className="ba-trait__dot"
                  style={{ left: `${Math.round(t.at * 100)}%` }}
                />
              </span>
              <span
                className={
                  t.at >= 0.5
                    ? "ba-trait__pole ba-trait__pole--to ba-trait__pole--near"
                    : "ba-trait__pole ba-trait__pole--to"
                }
              >
                {t.to}
              </span>
            </div>
          ))}
        </div>
      ),
      ground: "paper",
      key: "personality",
      section: "Personality",
    });
  }
  pages.push(...voicePages(g));
  if (g.imagery) {
    pages.push({
      body:
        photos.length > 0 ? (
          <div className="ba-imagery">
            <div className="ba-imagery__text">
              <h3 className="ba-title">Imagery</h3>
              <p className={sized("ba-body", g.imagery, 420)}>{g.imagery}</p>
            </div>
            <div className="ba-imagery__grid">
              {photos.slice(0, 3).map((src) => (
                <Picture key={src} src={src} />
              ))}
            </div>
          </div>
        ) : (
          <Statement label="Imagery" text={g.imagery} />
        ),
      ground: "surface",
      key: "imagery",
      section: "Imagery",
    });
  }
  return pages;
};

/** The sections in order, once each, for the opener's contents. */
const contentsOf = (spreads: Spread[]) =>
  spreads.reduce<{ name: string; page: number }[]>((list, s, i) => {
    if (!list.some((c) => c.name === s.section)) {
      list.push({ name: s.section, page: i + 2 });
    }
    return list;
  }, []);

export function GuideBrandAnalysis({
  accent,
  guidelines: g,
  photos,
}: {
  accent: string;
  guidelines: BrandGuidelines;
  photos: string[];
}) {
  const style = { "--ba-accent": accent } as CSSProperties;
  const spreads = spreadsOf(g, photos);
  return (
    <div className="brand-analysis" style={style}>
      <Page ground="accent" number={1} section="Brand analysis">
        <div className="ba-opener">
          <h3 className="ba-opener__title">
            Brand
            <br />
            analysis
          </h3>
          <ol className="ba-contents">
            {contentsOf(spreads).map((c) => (
              <li key={c.name}>
                <span>{c.name}</span>
                <span className="ba-page__num">{pad(c.page)}</span>
              </li>
            ))}
          </ol>
        </div>
      </Page>
      {spreads.map((s, i) => (
        <Page ground={s.ground} key={s.key} number={i + 2} section={s.section}>
          {s.body}
        </Page>
      ))}
    </div>
  );
}
