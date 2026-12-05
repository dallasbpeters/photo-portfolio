import { Moon, Sun, Sunrise, Sunset } from "lucide-react";
import { useContext, useEffect, useRef } from "react";
import { fillCss } from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  SKY_LOOKS,
  SKY_TIME_LABELS,
  SKY_TIMES,
  type SkyData,
} from "../../../config/pageSky.js";
import { SiteMarkupContext } from "../../components/review/siteStates";
import { runSky } from "../../sites/skyRuntime";
import { PageSectionShader } from "./PageSectionShader";
import "./SkySection.css";

/**
 * On the site the sky sits behind the whole page, and the page's sections
 * sit over it: the hero's canvas shows the sky through.
 */
const ON_THE_SITE = `.site-section.site-sky{position:fixed;inset:0;z-index:0;height:auto;pointer-events:none}
.site-hero-wrap{z-index:1}
.site-section:not(.site-sky):not(.site-section--hero){position:relative;z-index:1}
.site-hero-wrap .page-design__sheet{background:transparent!important}
.site-sky__cycle{position:fixed}`;

/** Each time of day's icon, on the visitor's switch. */
const TIME_ICONS = { dawn: Sunrise, day: Sun, dusk: Sunset, night: Moon };

/**
 * A Sky section (config/pageSky.ts). On the site it is the page's
 * background, drawn by its own script (siteDocument.ts); in the builder it
 * is a preview box at its place in the list, drawn here.
 */
export function SkySection({
  section,
  sky,
}: {
  section: PageContentSection;
  sky: SkyData;
}) {
  const { anchor, fill, image, shader } = section;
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
    // The section's own fill or picture is the sky behind the clouds: the
    // painted gradient steps aside for it.
    ...(fill || image ? { ownGround: true } : {}),
    // On the site, the visitor's own time of day, by their clock.
    ...(site ? { local: true } : {}),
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
        <div
          aria-hidden="true"
          className="site-sky__paint"
          style={fill ? { background: fillCss(fill) } : undefined}
        >
          {image ? (
            <div
              className="site-sky__image"
              style={{
                backgroundImage: `url("${encodeURI(image.url)}")`,
                backgroundPosition: image.position,
                backgroundSize: image.fit,
                opacity: image.opacity / 100,
              }}
            />
          ) : null}
          {shader ? (
            <PageSectionShader
              opacity={(section.shaderOpacity ?? 40) / 100}
              shader={shader}
            />
          ) : null}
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
        // One icon at the bottom right: each press moves to the next time.
        <button
          aria-label={`Time of day: ${SKY_TIME_LABELS[sky.time]}. Change it`}
          className="site-sky__cycle"
          data-sky-cycle
          data-sky-now={sky.time}
          type="button"
        >
          {SKY_TIMES.map((t) => {
            const Icon = TIME_ICONS[t];
            return (
              <span aria-hidden="true" data-sky-icon={t} key={t}>
                <Icon strokeWidth={1.75} />
              </span>
            );
          })}
        </button>
      ) : null}
    </>
  );
}
