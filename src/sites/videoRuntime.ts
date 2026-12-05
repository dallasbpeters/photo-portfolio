/**
 * A Video item's own player (ConceptMediaPreview.tsx VideoPreview): its play
 * pill plays the clip, with sound unless it is set to stay muted; a click
 * on the playing clip pauses it and brings the pill back. The same code
 * runs in the builder and, as a copy of its text, on a published page
 * (siteDocument.ts), so it uses nothing from outside itself.
 */
export function bindVideoPlayer(box: HTMLElement): () => void {
  const video = box.querySelector("video");
  const button = box.querySelector<HTMLButtonElement>("[data-video-play]");
  const label = button?.querySelector<HTMLElement>(
    ".concept-video__play-label"
  );
  if (!(video && button) || box.dataset.videoBound === "1") {
    return () => undefined;
  }
  box.dataset.videoBound = "1";
  // The pill stays over a clip that loops quietly on its own, and goes once
  // it is pressed; a pause brings it back.
  let started = false;
  const show = () => {
    button.hidden = started && !video.paused;
  };
  // A browser that refuses sound still plays it muted.
  const playMuted = async () => {
    video.muted = true;
    try {
      await video.play();
    } catch {
      // Nothing more to try.
    }
  };
  const play = () => {
    started = true;
    if (box.dataset.videoMuted !== "1") {
      video.muted = false;
    }
    // A clip already looping quietly starts again from the top.
    if (!video.paused) {
      video.currentTime = 0;
    }
    video.play().catch(playMuted);
    show();
  };
  const onClip = () => {
    if (!(video.paused || video.controls)) {
      video.pause();
    }
  };
  // The pill rides the pointer over the clip in place of the cursor, and
  // drifts back to the middle when the pointer leaves. Touch keeps it put.
  const follow = (e: PointerEvent) => {
    if (!label || e.pointerType !== "mouse") {
      return;
    }
    const r = button.getBoundingClientRect();
    // The builder draws the page scaled: move by the page's own pixels.
    const scale = r.width / (button.offsetWidth || r.width);
    label.style.setProperty(
      "--x",
      `${(e.clientX - r.left - r.width / 2) / scale}px`
    );
    label.style.setProperty(
      "--y",
      `${(e.clientY - r.top - r.height / 2) / scale}px`
    );
    button.dataset.tracking = "1";
  };
  const settle = () => {
    label?.style.setProperty("--x", "0px");
    label?.style.setProperty("--y", "0px");
    delete button.dataset.tracking;
  };
  button.addEventListener("click", play);
  button.addEventListener("pointermove", follow);
  button.addEventListener("pointerleave", settle);
  video.addEventListener("click", onClip);
  video.addEventListener("play", show);
  video.addEventListener("pause", show);
  show();
  return () => {
    button.removeEventListener("click", play);
    button.removeEventListener("pointermove", follow);
    button.removeEventListener("pointerleave", settle);
    video.removeEventListener("click", onClip);
    video.removeEventListener("play", show);
    video.removeEventListener("pause", show);
    delete box.dataset.videoBound;
  };
}
