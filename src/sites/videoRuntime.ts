/**
 * A Video item's own player (ConceptMediaPreview.tsx VideoPreview): its play
 * button plays the clip, with sound unless it is set to stay muted; a click
 * on the playing clip pauses it and brings the button back. The same code
 * runs in the builder and, as a copy of its text, on a published page
 * (siteDocument.ts), so it uses nothing from outside itself.
 */
export function bindVideoPlayer(box: HTMLElement): () => void {
  const video = box.querySelector("video");
  const button = box.querySelector<HTMLButtonElement>("[data-video-play]");
  if (!(video && button) || box.dataset.videoBound === "1") {
    return () => undefined;
  }
  box.dataset.videoBound = "1";
  const show = () => {
    button.hidden = !video.paused;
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
    if (box.dataset.videoMuted !== "1") {
      video.muted = false;
    }
    video.play().catch(playMuted);
  };
  const onClip = () => {
    if (!(video.paused || video.controls)) {
      video.pause();
    }
  };
  button.addEventListener("click", play);
  video.addEventListener("click", onClip);
  video.addEventListener("play", show);
  video.addEventListener("pause", show);
  show();
  return () => {
    button.removeEventListener("click", play);
    video.removeEventListener("click", onClip);
    video.removeEventListener("play", show);
    video.removeEventListener("pause", show);
    delete box.dataset.videoBound;
  };
}
