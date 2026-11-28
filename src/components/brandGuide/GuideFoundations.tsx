import type { CSSProperties } from "react";
import { hasGuidelines } from "../../../config/brandGuidelines.js";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { GuideSlotView, HubBlock } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";

/**
 * The brand's foundations as hub sections: the story beside a photo, who it
 * is for, the one claim and what it is not, the values as principles, the
 * personality on scales, and the voice as lines to say and lines not to.
 * Written by Write guidelines (api/_lib/brandGuidelines.ts).
 */

/** Where a trait sits between its two poles, as a share of the bar. */
const at = (value: number): string =>
  `${(Math.min(1, Math.max(0, value)) * 100).toFixed(1)}%`;

export function StorySection({ doc }: { doc: BrandKitDoc }) {
  const g = doc.guidelines;
  return (
    <section className="guide-sec" id="story">
      <GuideSectionHead intro={g.positioning || undefined} title="Story" />
      <div className="hub-split">
        <div className="hub-split__words">
          {g.story ? (
            <p className="hub-prose">{g.story}</p>
          ) : (
            <p className="guide-empty">
              No story yet. Choose Write guidelines to write it.
            </p>
          )}
        </div>
        <GuideSlotView doc={doc} ratio="4 / 5" slot="story" />
      </div>
      {g.audience ? (
        <HubBlock label="Who it is for">
          <p className="hub-prose">{g.audience}</p>
        </HubBlock>
      ) : null}
      {g.not ? (
        <HubBlock label="What it is not">
          <p className="hub-statement">{g.not}</p>
        </HubBlock>
      ) : null}
    </section>
  );
}

export function ValuesSection({ doc }: { doc: BrandKitDoc }) {
  const { values } = doc.guidelines;
  return (
    <section className="guide-sec" id="values">
      <GuideSectionHead
        intro={
          values.length > 0
            ? `${values.length} ideas guide what the brand makes and how it judges the work.`
            : undefined
        }
        title="Values"
      />
      {values.length > 0 ? (
        <ol className="hub-principles">
          {values.map((v) => (
            <li className="hub-principle" key={v.name}>
              <h3 className="hub-principle__name">{v.name}</h3>
              {v.why ? <p className="hub-principle__why">{v.why}</p> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="guide-empty">No values yet.</p>
      )}
    </section>
  );
}

export function VoiceSection({ doc }: { doc: BrandKitDoc }) {
  const { headlines, personality, voice } = doc.guidelines;
  return (
    <section className="guide-sec" id="voice">
      <GuideSectionHead
        intro={doc.voice || "How the brand speaks."}
        title="Voice"
      />
      {personality.length > 0 ? (
        <HubBlock label="Personality">
          <ul className="hub-traits">
            {personality.map((t) => (
              <li className="hub-trait" key={`${t.from}-${t.to}`}>
                <span className="hub-trait__pole">{t.from}</span>
                <span
                  aria-label={`${Math.round(t.at * 100)}% toward ${t.to}`}
                  className="hub-trait__bar"
                  role="img"
                  style={{ "--at": at(t.at) } as CSSProperties}
                />
                <span className="hub-trait__pole hub-trait__pole--end">
                  {t.to}
                </span>
              </li>
            ))}
          </ul>
        </HubBlock>
      ) : null}
      {voice.length > 0 ? (
        <HubBlock label="Principles">
          <ul className="hub-voice">
            {voice.map((p) => (
              <li className="hub-voice__row" key={p.principle}>
                <h4 className="hub-voice__principle">{p.principle}</h4>
                {p.onBrand ? (
                  <p className="hub-voice__say">
                    <span className="hub-voice__tag">Say</span>
                    {p.onBrand}
                  </p>
                ) : null}
                {p.offBrand ? (
                  <p className="hub-voice__not">
                    <span className="hub-voice__tag">Not</span>
                    {p.offBrand}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </HubBlock>
      ) : null}
      {headlines.length > 0 ? (
        <HubBlock label="Headlines">
          <ul className="hub-headlines">
            {headlines.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </HubBlock>
      ) : null}
      {hasGuidelines(doc.guidelines) ? null : (
        <p className="guide-empty">
          No guidelines yet. Choose Write guidelines to write them.
        </p>
      )}
    </section>
  );
}
