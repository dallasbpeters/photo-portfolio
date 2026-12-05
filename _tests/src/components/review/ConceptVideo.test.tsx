import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ConceptMediaFields } from "../../../../src/components/admin/ConceptImageFields";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const CLIP = "https://store.public.blob.vercel-storage.com/boards/clips/a.mp4";

it("keeps a video's clip, poster and switches, and drops what isn't https", () => {
  const video = cleanElement({
    ...createConceptElement("video"),
    videoControls: true,
    videoFit: "contain",
    videoLoop: false,
    videoPoster: "javascript:alert(1)",
    videoUrl: CLIP,
  });
  expect(video.kind).toBe("video");
  expect(video).toMatchObject({
    videoControls: true,
    videoFit: "contain",
    videoLoop: false,
    videoUrl: CLIP,
  });
  expect(video.videoPoster).toBeUndefined();
});

it("plays a video on its own, muted and looping, on a published page", () => {
  const html = renderToStaticMarkup(
    <ReviewConceptElementView
      element={cleanElement({
        ...createConceptElement("video"),
        videoUrl: CLIP,
      })}
    />
  );
  const video = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector("video");
  expect(video?.getAttribute("src")).toBe(CLIP);
  for (const attr of ["autoplay", "muted", "loop", "playsinline"]) {
    expect(video?.hasAttribute(attr)).toBe(true);
  }
  expect(video?.hasAttribute("controls")).toBe(false);
});

it("shows an empty frame to fill, and the Video fields to fill it", () => {
  const element = cleanElement(createConceptElement("video"));
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <>
        <ReviewConceptElementView element={element} />
        <ConceptMediaFields
          canEditProp={() => true}
          element={element}
          onChange={() => undefined}
        />
      </>
    )
  );
  expect(host.querySelector(".concept-image--empty")).toBeTruthy();
  expect(host.textContent).toContain("Upload clip");
  expect(host.textContent).toContain("Plays on its own");
  act(() => root.unmount());
  host.remove();
});
