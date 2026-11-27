import type { CSSProperties } from "react";
import type { BrandGuidelines } from "../../../config/brandGuidelines.js";

/**
 * The brand's deep analysis, as designed blocks rather than prose: a numbered
 * opener, a claim set large, the story beside a photo, value cards, personality
 * spectrums and voice do/don't columns — in the brand's own faces and colours.
 * Colour and type are left to the guide's own Color and Type sections.
 */

const pad = (i: number): string => String(i + 1).padStart(2, "0");

/** The story and the imagery share the statement-beside-photo block. */
function Split({
  heading,
  body,
  photo,
}: {
  heading: string;
  body: string;
  photo: string | undefined;
}) {
  return (
    <section className="ba-split">
      <div className="ba-split__text">
        <h3 className="ba-heading">{heading}</h3>
        <p className="ba-body">{body}</p>
      </div>
      {photo ? (
        <img
          alt=""
          className="ba-split__photo"
          height={600}
          loading="lazy"
          src={photo}
          width={800}
        />
      ) : null}
    </section>
  );
}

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
  return (
    <div className="brand-analysis" style={style}>
      {g.audience ? (
        <section className="ba-open">
          <span className="ba-open__num">01</span>
          <div className="ba-open__body">
            <h3 className="ba-heading">Who it's for</h3>
            <p className="ba-lede">{g.audience}</p>
          </div>
        </section>
      ) : null}

      {g.positioning ? (
        <section className="ba-statement">
          <p className="ba-claim">{g.positioning}</p>
          {g.not ? (
            <p className="ba-not">
              <span>Not</span> {g.not}
            </p>
          ) : null}
        </section>
      ) : null}

      {g.story ? (
        <Split body={g.story} heading="The story" photo={photos[0]} />
      ) : null}

      {g.values.length > 0 ? (
        <section className="ba-block">
          <h3 className="guide-subhead">Values</h3>
          <div className="ba-cards">
            {g.values.map((v, i) => (
              <article className="ba-card" key={v.name}>
                <span className="ba-card__num">{pad(i)}</span>
                <h4 className="ba-card__name">{v.name}</h4>
                <p className="ba-body">{v.why}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {g.personality.length > 0 ? (
        <section className="ba-block">
          <h3 className="guide-subhead">Personality</h3>
          <div className="ba-spectra">
            {g.personality.map((t) => (
              <div className="ba-spectrum" key={`${t.from}-${t.to}`}>
                <span className="ba-spectrum__pole">{t.from}</span>
                <span className="ba-spectrum__track">
                  <span
                    className="ba-spectrum__dot"
                    style={{ left: `${Math.round(t.at * 100)}%` }}
                  />
                </span>
                <span className="ba-spectrum__pole ba-spectrum__pole--to">
                  {t.to}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {g.voice.length > 0 ? (
        <section className="ba-block">
          <h3 className="guide-subhead">Voice</h3>
          <div className="ba-voice">
            {g.voice.map((p) => (
              <div className="ba-voice__row" key={p.principle}>
                <h4 className="ba-voice__principle">{p.principle}</h4>
                <div className="ba-voice__pair">
                  <p className="ba-voice__do">
                    <span className="ba-voice__tag">Do</span>
                    {p.onBrand}
                  </p>
                  <p className="ba-voice__dont">
                    <span className="ba-voice__tag">Don't</span>
                    {p.offBrand}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {g.headlines.length > 0 ? (
            <ul className="ba-headlines">
              {g.headlines.map((h) => (
                <li className="ba-headline" key={h}>
                  {h}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {g.imagery ? (
        <Split
          body={g.imagery}
          heading="Imagery"
          photo={photos[1] ?? photos[0]}
        />
      ) : null}
    </div>
  );
}
