import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { docsSlugOf } from "../../../config/docsSite.js";
import { KIT_APPS } from "../../../config/kitApps.js";
import { pageDesignOf } from "../../../config/pageDesign.js";
import { PageDesignView } from "../../boards/pages/PageDesignView";
import { livePath } from "../../pages/LiveSitePage";
import { useSlotItem } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import "./GuideWebsite.css";

/** The widths the site is shown at, as its own layouts are drawn. */
const WIDTHS = [
  { label: "Desktop", width: 1280 },
  { label: "Tablet", width: 768 },
  { label: "Phone", width: 390 },
] as const;

/** A website page's address on its live site, or null until it is live. */
const liveHref = (page: ReturnType<typeof pageDesignOf>): string | null => {
  const route = page?.route;
  return route?.live && route.site
    ? livePath(route.site, route.slug, route.home)
    : null;
};

/** The box's width, kept as the window resizes. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/**
 * The brand's website, running, in the guide: a website page put in the
 * Website slot from its board (Guide slot), shown live in a frame that can
 * be scrolled and clicked, at desktop, tablet or phone width. A page not yet
 * live is shown as drawn, with a word on how to make it run.
 *
 * Without a page in the slot: the app built from the kit (config/
 * kitApps.ts), such as Pretext or Unruly Authors, running in the same
 * frame; or else the kit's first website. Either must let dallaspeters.com
 * frame it (frame-ancestors).
 */
export function GuideWebsite({
  doc,
  kitName,
}: {
  doc: BrandKitDoc;
  kitName: string;
}) {
  const slot = doc.guideSlots.find((s) => s.slot === "website");
  const { item } = useSlotItem(slot?.boardId ?? null, slot?.itemId ?? "");
  const [shown, setShown] = useState<number>(WIDTHS[0].width);
  const box = useWidth();
  const app = KIT_APPS[docsSlugOf(kitName)];
  const demo = slot ? null : (app?.url ?? doc.websites[0] ?? null);
  if (!(slot || demo)) {
    return null;
  }
  const page =
    item?.kind === "frame" ? pageDesignOf(item.config ?? null) : null;
  const href = liveHref(page) ?? demo;
  // Drawn at its real width, scaled down to fit the guide's column.
  // Desktop fills the column: drawn at its width when that is wider than
  // a desktop screen, else at desktop width and scaled down to fit.
  const desktop = shown === WIDTHS[0].width;
  const drawn = desktop ? Math.max(shown, box.width) : shown;
  const scale = box.width > 0 ? Math.min(1, box.width / drawn) : 1;
  return (
    <section className="guide-sec" id="website">
      <GuideSectionHead
        intro="The brand's website, running. Scroll it, click through it, and see it at each screen size."
        title="Website"
      />
      {href ? (
        <div className="guide-website__bar">
          <fieldset className="guide-website__widths">
            <legend className="sr-only">Screen size</legend>
            {WIDTHS.map((w) => (
              <button
                aria-pressed={shown === w.width}
                className="guide-website__width"
                key={w.label}
                onClick={() => setShown(w.width)}
                type="button"
              >
                {w.label}
              </button>
            ))}
          </fieldset>
          <a
            className="guide-website__open"
            href={href}
            rel="noopener"
            target="_blank"
          >
            Open the site
          </a>
        </div>
      ) : null}
      <div
        className="guide-website__frame"
        ref={box.ref}
        style={{ "--site-scale": scale } as CSSProperties}
      >
        {href ? (
          <iframe
            className="guide-website__site"
            loading="lazy"
            src={href}
            style={{ width: drawn }}
            title={`${slot?.caption ?? item?.body ?? app?.title ?? "The website"}, live`}
          />
        ) : null}
        {!href && page ? (
          <>
            <PageDesignView fitToBounds page={page} />
            <p className="guide-website__note">
              Switch this page live in the builder (Website, Live) to show the
              site running here.
            </p>
          </>
        ) : null}
        {page || href ? null : (
          <p className="guide-website__note">
            {item
              ? "The Website slot holds a frame that is not a website page."
              : "Loading the website…"}
          </p>
        )}
      </div>
    </section>
  );
}
