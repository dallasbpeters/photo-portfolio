import { Film, ImageIcon } from "lucide-react";
import { type CSSProperties, useEffect, useRef } from "react";
import {
  VIDEO_PLAY_LABEL,
  videoPlayback,
} from "../../../config/conceptVideo.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { bindVideoPlayer } from "../../sites/videoRuntime";
import { optimizedAbsoluteSrc, PAGE_IMAGE_WIDTH } from "../OptimizedImage";

/** The brand's logo at its height, or a stand-in until one is chosen. */
export function LogoPreview({
  element,
  style,
}: {
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  const height = element.logoHeight ?? 32;
  return element.logoUrl ? (
    <img
      alt="Logo"
      className="concept-logo"
      height={height}
      src={element.logoUrl}
      style={{ ...style, height, width: "auto" }}
      width={height * 3}
    />
  ) : (
    <span
      className="concept-logo concept-logo--empty"
      style={{ ...style, height, minWidth: height * 3 }}
    >
      Logo
    </span>
  );
}

/**
 * A picture filling its layer, cropped or fitted by its fit. Until one is
 * chosen it is an empty frame, so the layer can be placed and sized first.
 */
export function ImagePreview({
  element,
  style,
}: {
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  const fitted = { ...style, objectFit: element.imageFit ?? "cover" };
  return element.imageUrl ? (
    <img
      alt={element.imageAlt ?? ""}
      className="concept-image"
      decoding="async"
      // Nominal: the layer's box sizes it (.concept-image).
      height={480}
      loading="lazy"
      src={optimizedAbsoluteSrc(element.imageUrl, PAGE_IMAGE_WIDTH)}
      style={fitted}
      width={640}
    />
  ) : (
    <span className="concept-image concept-image--empty" style={style}>
      <ImageIcon aria-hidden size={20} strokeWidth={1.5} />
    </span>
  );
}

/**
 * A video layer's clip in its own player: rounded with the layer's corners,
 * a round play button over it until it plays (videoRuntime.ts). It plays on
 * its own, muted and looping, unless set otherwise; its poster shows first.
 */
export function VideoPreview({
  element,
  style,
}: {
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  const { autoplay, controls, loop, muted, playButton } =
    videoPlayback(element);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = box.current;
    return el ? bindVideoPlayer(el) : undefined;
  });
  if (!element.videoUrl) {
    return (
      <span className="concept-image concept-image--empty" style={style}>
        <Film aria-hidden size={20} strokeWidth={1.5} />
      </span>
    );
  }
  return (
    <span
      className="concept-video"
      data-video-muted={element.videoMuted === true ? "1" : undefined}
      ref={box}
      style={style}
    >
      <video
        autoPlay={autoplay}
        className="concept-video__clip"
        controls={controls}
        key={`${element.videoUrl}:${autoplay}:${loop}:${muted}`}
        loop={loop}
        muted={muted}
        playsInline
        // A small copy of the poster: the original was several megabytes.
        poster={
          element.videoPoster
            ? optimizedAbsoluteSrc(element.videoPoster, PAGE_IMAGE_WIDTH)
            : undefined
        }
        preload="metadata"
        src={element.videoUrl}
        style={{ objectFit: element.videoFit ?? "cover" }}
      />
      {playButton && !controls ? (
        <button className="concept-video__play" data-video-play type="button">
          <span className="concept-video__play-label">
            {element.videoPlayLabel || VIDEO_PLAY_LABEL}
          </span>
        </button>
      ) : null}
    </span>
  );
}
