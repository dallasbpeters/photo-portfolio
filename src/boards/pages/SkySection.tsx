import { useContext, useEffect, useRef } from "react";
import {
  SKY_LOOKS,
  SKY_TIME_LABELS,
  SKY_TIMES,
  type SkyData,
} from "../../../config/pageSky.js";
import { SiteMarkupContext } from "../../components/review/siteStates";
import { runSky } from "../../sites/skyRuntime";
import "./SkySection.css";

/**
 * On the site the sky sits behind the whole page, and the page's sections
 * sit over it: the hero's canvas shows the sky through.
 */
const ON_THE_SITE = `.site-section.site-sky{position:fixed;inset:0;z-index:0;height:auto;pointer-events:none}
.site-hero-wrap{z-index:1}
.site-section:not(.site-sky):not(.site-section--hero){position:relative;z-index:1}
.site-hero-wrap .page-design__sheet{background:transparent!important}
.site-sky__times{position:fixed}`;

/**
 * A Sky section (config/pageSky.ts). On the site it is the page's
 * background, drawn by its own script (siteDocument.ts); in the builder it
 * is a preview box at its place in the list, drawn here.
 */
export function SkySection({ anchor, sky }: { anchor: string; sky: SkyData }) {
  const ref = useRef<HTMLElement>(null);
  const site = useContext(SiteMarkupContext);
  const config = JSON.stringify({
    count: sky.count,
    images: sky.images,
    // Each time's preset, with the colors set in the builder over it.
    looks: Object.fromEntries(
      SKY_TIMES.map((t) => [t, { ...SKY_LOOKS[t], ...(sky.looks[t] ?? {}) }])
    ),
    parallax: sky.parallax,
    size: sky.size,
    speed: sky.speed,
    time: sky.time,
  });
  useEffect(() => {
    // Started again whenever what it draws changes (the config).
    const el = ref.current;
    return el && config ? runSky(el) : undefined;
  }, [config]);
  return (
    <>
      <section
        aria-label="Sky"
        className="site-section site-sky"
        data-sky={config}
        id={anchor}
        ref={ref}
      >
        {site ? <style>{ON_THE_SITE}</style> : null}
        <div aria-hidden="true" className="site-sky__paint">
          <canvas className="site-sky__canvas" />
        </div>
        {site ? null : (
          <p className="site-sky__note">
            The sky: on the site it sits behind the whole page.
          </p>
        )}
      </section>
      {/* Beside the sky, not in it: over the page, where it can be clicked. */}
      {sky.switcher ? (
        <fieldset className="site-sky__times">
          <legend className="site-sky__label">Time of day</legend>
          {SKY_TIMES.map((t) => (
            <button
              aria-pressed={t === sky.time}
              className="site-sky__time"
              data-sky-time={t}
              key={t}
              type="button"
            >
              {SKY_TIME_LABELS[t]}
            </button>
          ))}
        </fieldset>
      ) : null}
    </>
  );
}
