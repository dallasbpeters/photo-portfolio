import type { CSSProperties, ReactNode } from "react";
import type {
  BrandGuidelines,
  BrandValue,
  VoicePrinciple,
} from "../../../config/brandGuidelines.js";
import "./GuideBrandAnalysis.css";

/**
 * The brand's deep analysis, laid out as a brand book is: a run of landscape
 * pages on one twelve-column grid, the brand, section and page number along
 * the top of each. An opener with the contents, the audience, the
 * positioning claim on the dark ground, the story, the values, personality
 * as poles, and the voice as headlines it would write and lines it would and
 * wouldn't. Where the brand has photos they take half a page; where it has
 * none the pages are set in type alone, never padded out with a colour block.
 * The imagery brief, colour and type are left to the guide's own sections.
 */

const pad = (n: number): string => String(n).padStart(2, "0");

const SENTENCE_END = /(?<=[.!?])\s+/;

const sentences = (text: string): string[] =>
  text.split(SENTENCE_END).filter((s) => s.trim() !== "");

/** The first sentence, set large; the rest is set beside it. */
const lead = (text: string): string => sentences(text)[0] ?? text;
const rest = (text: string): string => sentences(text).slice(1).join(" ");

/** A class and its "--long" modifier, for words past `limit` characters. */
const sized = (base: string, text: string, limit: number): string =>
  text.length > limit ? `${base} ${base}--long` : base;

/** As many sample headlines as one page holds at a size worth setting. */
const MAX_HEADLINES = 4;
/** Voice rows to a page before the table goes on to the next. */
const VOICE_ROWS = 4;

type Ground = "accent" | "ink" | "paper" | "surface";

interface Spread {
  body: ReactNode;
  ground: Ground;
  key: string;
  /** The section's name in the contents and along the top of its pages. */
  section: string;
}

function Page({
  brand,
  children,
  ground,
  number,
  section,
}: {
  brand: string;
  children: ReactNode;
  ground: Ground;
  number: number;
  section: string;
}) {
  return (
    <section className={`ba-page ba-page--${ground}`}>
      <header className="ba-page__top">
        <span className="ba-page__brand">{brand}</span>
        <span className="ba-page__section">{section}</span>
        <span className="ba-page__num">{pad(number)}</span>
      </header>
      <div className="ba-page__body">{children}</div>
    </section>
  );
}

function Photo({ src }: { src: string }) {
  return (
    <img
      alt=""
      className="ba-photo"
      height={900}
      loading="lazy"
      src={src}
      width={800}
    />
  );
}

function Audience({ text }: { text: string }) {
  return (
    <>
      <h3 className="ba-label ba-at-top">Who we serve</h3>
      <p className={sized("ba-lede ba-audience__lede", lead(text), 120)}>
        {lead(text)}
      </p>
      {rest(text) ? (
        <p className="ba-body ba-audience__body">{rest(text)}</p>
      ) : null}
    </>
  );
}

function Positioning({ claim, not }: { claim: string; not: string }) {
  const nots = sentences(not);
  return (
    <>
      <h3 className="ba-label ba-at-top">Our promise</h3>
      <p className={sized("ba-claim", claim, 110)}>{claim}</p>
      {nots.length > 0 ? (
        <div className="ba-nots">
          <h4 className="ba-label ba-nots__label">What we are not</h4>
          <ul
            className="ba-nots__list"
            style={{ "--ba-count": nots.length } as CSSProperties}
          >
            {nots.map((n) => (
              <li className="ba-nots__item" key={n}>
                {n}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

function Story({ photo, text }: { photo: string | undefined; text: string }) {
  if (photo) {
    return (
      <>
        <div className="ba-half ba-half--left">
          <Photo src={photo} />
        </div>
        <div className="ba-half-text ba-half-text--right">
          <h3 className="ba-label">Where we come from</h3>
          <p className={sized("ba-body", text, 520)}>{text}</p>
        </div>
      </>
    );
  }
  return (
    <>
      <h3 className="ba-label ba-at-top">Where we come from</h3>
      <p className={sized("ba-lede ba-story__lede", lead(text), 90)}>
        {lead(text)}
      </p>
      {rest(text) ? (
        <p className={sized("ba-body ba-story__body", rest(text), 520)}>
          {rest(text)}
        </p>
      ) : null}
    </>
  );
}

/** Every value on one page, side by side, when there are no photos. */
function ValueColumns({ values }: { values: BrandValue[] }) {
  const columns = values.length > 4 ? 3 : values.length;
  return (
    <>
      <h3 className="ba-label ba-at-top">What we stand for</h3>
      <ol
        className="ba-values"
        style={{ "--ba-count": columns } as CSSProperties}
      >
        {values.map((v, i) => (
          <li className="ba-values__item" key={v.name}>
            <span className="ba-values__num">{pad(i + 1)}</span>
            <h4 className="ba-values__name">{v.name}</h4>
            <p className={sized("ba-body ba-values__why", v.why, 200)}>
              {v.why}
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}

/** One value to a page beside a photo, the photo swapping sides. */
function ValuePhoto({
  count,
  index,
  photo,
  value,
}: {
  count: number;
  index: number;
  photo: string;
  value: BrandValue;
}) {
  const flip = index % 2 === 1;
  return (
    <>
      <div
        className={flip ? "ba-half ba-half--right" : "ba-half ba-half--left"}
      >
        <Photo src={photo} />
      </div>
      <div
        className={
          flip
            ? "ba-half-text ba-half-text--left"
            : "ba-half-text ba-half-text--right"
        }
      >
        <span className="ba-values__num">
          {pad(index + 1)} / {pad(count)}
        </span>
        <h4 className="ba-values__name ba-values__name--large">{value.name}</h4>
        <p className={sized("ba-body", value.why, 260)}>{value.why}</p>
      </div>
    </>
  );
}

const valuePages = (g: BrandGuidelines, photos: string[]): Spread[] => {
  if (g.values.length === 0) {
    return [];
  }
  if (photos.length === 0) {
    return [
      {
        body: <ValueColumns values={g.values} />,
        ground: "paper",
        key: "values",
        section: "Our values",
      },
    ];
  }
  return g.values.map((v, i) => ({
    body: (
      <ValuePhoto
        count={g.values.length}
        index={i}
        photo={photos[(i + 1) % photos.length] ?? photos[0]}
        value={v}
      />
    ),
    ground: i % 2 ? "surface" : "paper",
    key: `value-${v.name}`,
    section: "Our values",
  }));
};

/** Seven steps from one pole to the other; the middle one is neither. */
const STEPS = 7;
const MIDDLE = (STEPS - 1) / 2;
/** The scale's steps, named for the column heads; each id is a key. */
const SCALE = [
  { id: "from-3", word: "Very" },
  { id: "from-2", word: "Quite" },
  { id: "from-1", word: "A little" },
  { id: "middle", word: "Neither" },
  { id: "to-1", word: "A little" },
  { id: "to-2", word: "Quite" },
  { id: "to-3", word: "Very" },
] as const;

/** Which of the seven steps a 0 to 1 position falls on. */
const stepOf = (at: number): number =>
  Math.min(STEPS - 1, Math.max(0, Math.round(at * (STEPS - 1))));

/** The trait in words: the pole the brand leans to, and how far. */
const leanOf = (from: string, to: string, at: number) => {
  const step = stepOf(at);
  const away = Math.abs(step - MIDDLE);
  if (away === 0) {
    return { how: "Balanced", pole: `${from} and ${to}` };
  }
  const how = ["", "A little", "Clearly", "Firmly"][away] ?? "Firmly";
  return { how, pole: step > MIDDLE ? to : from };
};

/** A cell's state: the step the brand is on, or between it and the middle. */
const cellClass = (cell: number, step: number): string => {
  if (cell === step) {
    return "ba-scale__cell ba-scale__cell--on";
  }
  const between =
    (cell > MIDDLE && cell < step) || (cell < MIDDLE && cell > step);
  return between ? "ba-scale__cell ba-scale__cell--path" : "ba-scale__cell";
};

function Traits({ traits }: { traits: BrandGuidelines["personality"] }) {
  return (
    <>
      <h3 className="ba-label ba-at-top">How we come across</h3>
      <div className="ba-scale">
        <div aria-hidden className="ba-scale__row ba-scale__row--head">
          <span className="ba-scale__cells">
            {SCALE.map((c) => (
              <span className="ba-scale__word" key={c.id}>
                {c.word}
              </span>
            ))}
          </span>
        </div>
        {traits.map((t) => {
          const step = stepOf(t.at);
          const lean = leanOf(t.from, t.to, t.at);
          return (
            <div className="ba-scale__row" key={`${t.from}-${t.to}`}>
              <p className="ba-scale__lean">
                <span className="ba-scale__how">{lean.how}</span>
                <span className="ba-scale__pole-name">{lean.pole}</span>
              </p>
              <span
                className={
                  step < MIDDLE
                    ? "ba-scale__end ba-scale__end--near"
                    : "ba-scale__end"
                }
              >
                {t.from}
              </span>
              <span
                aria-label={`${lean.how} ${lean.pole}`}
                className="ba-scale__cells"
                role="img"
              >
                {SCALE.map((c, cell) => (
                  <span className={cellClass(cell, step)} key={c.id} />
                ))}
              </span>
              <span
                className={
                  step > MIDDLE
                    ? "ba-scale__end ba-scale__end--to ba-scale__end--near"
                    : "ba-scale__end ba-scale__end--to"
                }
              >
                {t.to}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Headlines({ lines }: { lines: string[] }) {
  return (
    <>
      <div className="ba-sound__head">
        <h3 className="ba-label">Headlines in our voice</h3>
        <p className="ba-body ba-muted">
          Write like this: short, plain and sure.
        </p>
      </div>
      <ol className="ba-headlines">
        {lines.map((h, i) => (
          <li className="ba-headline" key={h}>
            <span className="ba-headline__num">{pad(i + 1)}</span>
            <span className={sized("ba-headline__text", h, 70)}>{h}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function VoiceTable({ rows }: { rows: VoicePrinciple[] }) {
  return (
    <div className="ba-voice">
      <div className="ba-voice__row ba-voice__row--head">
        <span>Rule</span>
        <span>Write</span>
        <span>Never write</span>
      </div>
      {rows.map((p) => (
        <div className="ba-voice__row" key={p.principle}>
          <h4 className="ba-voice__principle">{p.principle}</h4>
          <p className="ba-voice__do">{p.onBrand}</p>
          <p className="ba-voice__dont">{p.offBrand}</p>
        </div>
      ))}
    </div>
  );
}

const voicePages = (g: BrandGuidelines): Spread[] => {
  const pages: Spread[] = [];
  if (g.headlines.length > 0) {
    pages.push({
      body: <Headlines lines={g.headlines.slice(0, MAX_HEADLINES)} />,
      ground: "paper",
      key: "headlines",
      section: "Our voice",
    });
  }
  for (let at = 0; at < g.voice.length; at += VOICE_ROWS) {
    pages.push({
      body: <VoiceTable rows={g.voice.slice(at, at + VOICE_ROWS)} />,
      ground: "surface",
      key: `voice-${at}`,
      section: "Our voice",
    });
  }
  return pages;
};

const spreadsOf = (g: BrandGuidelines, photos: string[]): Spread[] => {
  const pages: Spread[] = [];
  if (g.audience) {
    pages.push({
      body: <Audience text={g.audience} />,
      ground: "paper",
      key: "audience",
      section: "Our audience",
    });
  }
  if (g.positioning) {
    pages.push({
      body: <Positioning claim={g.positioning} not={g.not} />,
      ground: "ink",
      key: "positioning",
      section: "Our position",
    });
  }
  if (g.story) {
    pages.push({
      body: <Story photo={photos[0]} text={g.story} />,
      ground: "surface",
      key: "story",
      section: "Our story",
    });
  }
  pages.push(...valuePages(g, photos));
  if (g.personality.length > 0) {
    pages.push({
      body: <Traits traits={g.personality} />,
      ground: "paper",
      key: "personality",
      section: "Our personality",
    });
  }
  pages.push(...voicePages(g));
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
  brand = "",
  guidelines: g,
  photos,
}: {
  accent: string;
  /** The brand's name, along the top of every page. */
  brand?: string;
  guidelines: BrandGuidelines;
  photos: string[];
}) {
  const style = { "--ba-accent": accent } as CSSProperties;
  const spreads = spreadsOf(g, photos);
  return (
    <div className="brand-analysis" style={style}>
      <Page brand={brand} ground="accent" number={1} section="Contents">
        <h3 className="ba-opener__title">
          Brand
          <br />
          guidelines
        </h3>
        <ol className="ba-contents">
          {contentsOf(spreads).map((c) => (
            <li key={c.name}>
              <span>{c.name}</span>
              <span className="ba-page__num">{pad(c.page)}</span>
            </li>
          ))}
        </ol>
      </Page>
      {spreads.map((s, i) => (
        <Page
          brand={brand}
          ground={s.ground}
          key={s.key}
          number={i + 2}
          section={s.section}
        >
          {s.body}
        </Page>
      ))}
    </div>
  );
}
