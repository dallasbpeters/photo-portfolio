import type { ConceptImageFit } from "./conceptKinds.js";
import { str } from "./conceptValues.js";

/**
 * A video layer: a clip in any slot, card or chapter. It plays on its own,
 * muted and looping, unless set otherwise; a poster shows before it loads.
 */
export interface ConceptVideo {
  /** Plays as soon as it is on screen. Browsers only allow it muted. */
  videoAutoplay?: boolean;
  /** Shows the browser's play, pause and volume controls. */
  videoControls?: boolean;
  /** How the clip meets its box (CSS object-fit). Default cover. */
  videoFit?: ConceptImageFit;
  /** Starts again at the end. */
  videoLoop?: boolean;
  /** Plays without sound. */
  videoMuted?: boolean;
  /** A play pill over the clip that follows the pointer, until it plays. Default on. */
  videoPlayButton?: boolean;
  /** The play pill's words. Default "Play reel". */
  videoPlayLabel?: string;
  /** A picture shown until the clip plays. */
  videoPoster?: string;
  /** The clip's address. Absent: an empty frame to fill. */
  videoUrl?: string;
}

export const VIDEO_STYLE_KEYS = [
  "videoUrl",
  "videoPoster",
  "videoFit",
  "videoAutoplay",
  "videoLoop",
  "videoMuted",
  "videoControls",
  "videoPlayButton",
  "videoPlayLabel",
] as const;

/** The play pill's words when none are set. */
export const VIDEO_PLAY_LABEL = "Play reel";

const WEB = /^https:\/\//i;
const FITS = ["cover", "contain", "fill"] as const;

const address = (value: unknown) => {
  const url = str(value, 2048).trim();
  return WEB.test(url) && URL.canParse(url) ? url : undefined;
};

/**
 * A video layer's fields, kept when well formed. Unset switches mean the
 * defaults: plays, muted, loops, no controls.
 */
export const cleanVideo = (raw: Partial<ConceptVideo>): ConceptVideo => {
  const videoUrl = address(raw.videoUrl);
  const videoPoster = address(raw.videoPoster);
  const fit = FITS.find((value) => value === raw.videoFit);
  const videoPlayLabel = str(raw.videoPlayLabel, 40).trim();
  const flag = (key: keyof ConceptVideo) =>
    typeof raw[key] === "boolean" ? { [key]: raw[key] } : {};
  return {
    ...(videoUrl ? { videoUrl } : {}),
    ...(videoPoster ? { videoPoster } : {}),
    ...(fit && fit !== "cover" ? { videoFit: fit } : {}),
    ...flag("videoAutoplay"),
    ...flag("videoLoop"),
    ...flag("videoMuted"),
    ...flag("videoControls"),
    ...flag("videoPlayButton"),
    ...(videoPlayLabel ? { videoPlayLabel } : {}),
  };
};

/** The switches as the clip plays: each its own, or the default. */
export const videoPlayback = (video: ConceptVideo) => {
  const autoplay = video.videoAutoplay !== false;
  return {
    autoplay,
    controls: video.videoControls === true,
    loop: video.videoLoop !== false,
    // A clip that plays on its own must be muted, or browsers block it.
    muted: autoplay || video.videoMuted !== false,
    playButton: video.videoPlayButton !== false,
  };
};
