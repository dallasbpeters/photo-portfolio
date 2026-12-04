import { type CSSProperties, useEffect, useState } from "react";
import { everyElement } from "../../../config/conceptSlots.js";
import { stepsOf } from "../../../config/conceptSteps.js";
import { framerScope } from "../../../config/framerComponent.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { renderSitePage } from "../../sites/renderSitePage";
import { PageDesignView } from "./PageDesignView";

export function PagePlayback({
  page,
  paletteStyle,
}: {
  page: PageDesign;
  paletteStyle: CSSProperties;
}) {
  const scoped =
    everyElement(stepsOf(page.concept)[0]?.elements ?? []).some(
      (el) => el.framer && framerScope(el.framer) === "page"
    ) || Boolean(page.sections?.some((s) => s.placement === "stage"));
  return scoped ? (
    <FramerPagePreview page={page} paletteStyle={paletteStyle} />
  ) : (
    <PageDesignView page={page} />
  );
}

function FramerPagePreview({
  page,
  paletteStyle,
}: {
  page: PageDesign;
  paletteStyle: CSSProperties;
}) {
  const [html, setHtml] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    renderSitePage(
      {
        ...page,
        route: page.route ?? {
          description: "",
          home: false,
          slug: "preview",
          title: "Page preview",
        },
      },
      { inlinePreview: true, pageHref: () => "#", paletteStyle, siteName: "" }
    )
      .then((doc) => {
        if (current) {
          setError("");
          setHtml(doc);
        }
      })
      .catch(() => {
        if (current) {
          setError("Could not load the page preview.");
        }
      });
    return () => {
      current = false;
    };
  }, [page, paletteStyle]);
  if (error) {
    return <p role="status">{error}</p>;
  }
  if (!html) {
    return <p role="status">Loading preview…</p>;
  }
  return (
    <iframe
      allow="webgpu *"
      className="page-design__playback"
      sandbox="allow-scripts allow-popups"
      srcDoc={html}
      // As tall as the window: the sections below the canvas scroll inside
      // it (the frame can't report its own height across its sandbox).
      style={{ height: `max(${page.height}px, calc(100dvh - 4rem))` }}
      title="Page preview"
    />
  );
}
