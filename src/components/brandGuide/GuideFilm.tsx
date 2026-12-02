import { Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { KitFilm } from "../../../config/kitFilm.js";
import posthog from "../../lib/posthog";
import "./GuideFilm.css";

/**
 * The brand film in the guide's hero. In the card it loops, muted, with a
 * "Play reel" pill that follows the pointer over it; pressed, the card itself grows out to fill the
 * screen and the film starts again from the top with sound, with its own
 * controls. Closing (the X, Escape, or the film ending) shrinks it back
 * into the card, where it carries on looping quietly.
 *
 * The same video element travels both ways, so nothing reloads or jumps:
 * the stage is laid fixed over the window and its box is animated from the
 * card's rect to the window's and back.
 */

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const OPEN_MS = 620;
const CLOSE_MS = 520;
const RADIUS = "1.25rem";
/** How long the controls stay up after the pointer stops. */
const IDLE_MS = 2400;

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clock = (s: number) => {
  const t = Number.isFinite(s) ? Math.max(0, Math.floor(s)) : 0;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

interface Box {
  height: number;
  left: number;
  top: number;
  width: number;
}

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { height: r.height, left: r.left, top: r.top, width: r.width };
};

const frame = (b: Box, radius: string): Keyframe => ({
  borderRadius: radius,
  height: `${b.height}px`,
  left: `${b.left}px`,
  top: `${b.top}px`,
  width: `${b.width}px`,
});

const windowBox = (): Box => ({
  height: window.innerHeight,
  left: 0,
  top: 0,
  width: window.innerWidth,
});

/** The full-screen film's own controls: close, play, time, seek, sound. */
function FilmControls({
  closeRef,
  duration,
  muted,
  name,
  onClose,
  onSeek,
  onToggle,
  onToggleMute,
  playing,
  time,
}: {
  closeRef: RefObject<HTMLButtonElement | null>;
  duration: number;
  muted: boolean;
  name: string;
  onClose: () => void;
  onSeek: (time: number) => void;
  onToggle: () => void;
  onToggleMute: () => void;
  playing: boolean;
  time: number;
}) {
  return (
    <div className="guide-film__controls">
      <button
        aria-label={`Close ${name}`}
        className="guide-film__close"
        onClick={onClose}
        ref={closeRef}
        type="button"
      >
        <X aria-hidden size={20} />
      </button>
      <div className="guide-film__bar">
        <button
          aria-label={playing ? "Pause" : "Play"}
          className="guide-film__icon"
          onClick={onToggle}
          type="button"
        >
          {playing ? (
            <Pause aria-hidden size={18} />
          ) : (
            <Play aria-hidden size={18} />
          )}
        </button>
        <span className="guide-film__time">{clock(time)}</span>
        <input
          aria-label="Seek"
          className="guide-film__seek"
          max={duration || 0}
          min={0}
          onChange={(e) => onSeek(Number(e.target.value))}
          step={0.1}
          style={
            {
              "--seek": `${duration ? (time / duration) * 100 : 0}%`,
            } as CSSProperties
          }
          type="range"
          value={time}
        />
        <span className="guide-film__time">{clock(duration)}</span>
        <button
          aria-label={muted ? "Sound on" : "Sound off"}
          className="guide-film__icon"
          onClick={onToggleMute}
          type="button"
        >
          {muted ? (
            <VolumeX aria-hidden size={18} />
          ) : (
            <Volume2 aria-hidden size={18} />
          )}
        </button>
      </div>
    </div>
  );
}

export function GuideFilm({ film }: { film: KitFilm }) {
  const slot = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const from = useRef<Box | null>(null);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef<number | undefined>(undefined);
  const label = useRef<HTMLSpanElement>(null);
  const [tracking, setTracking] = useState(false);
  const name = film.label || "Brand film";

  // The label rides the pointer over the card in place of the cursor, and
  // drifts back to the middle when the pointer leaves. Touch keeps it put.
  const follow = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const el = label.current;
    if (!el || e.pointerType !== "mouse") {
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - r.left - r.width / 2}px`);
    el.style.setProperty("--y", `${e.clientY - r.top - r.height / 2}px`);
    setTracking(true);
  };

  const settleLabel = () => {
    label.current?.style.setProperty("--x", "0px");
    label.current?.style.setProperty("--y", "0px");
    setTracking(false);
  };

  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), IDLE_MS);
  }, []);

  const expand = () => {
    const v = video.current;
    if (!(slot.current && v)) {
      return;
    }
    from.current = boxOf(slot.current);
    v.currentTime = 0;
    v.muted = false;
    v.loop = false;
    setMuted(false);
    v.play()
      .catch(() => {
        // A browser that refuses sound still plays it muted.
        v.muted = true;
        setMuted(true);
        return v.play();
      })
      .catch(() => undefined);
    setOpen(true);
    wake();
    posthog.capture("brand_film_played", { film: name, url: film.url });
  };

  const collapse = useCallback(() => {
    const el = stage.current;
    const card = slot.current;
    if (!(el && card) || closing) {
      return;
    }
    const settle = () => {
      const v = video.current;
      if (v) {
        v.muted = true;
        v.loop = true;
        setMuted(true);
        if (!reduced()) {
          void v.play().catch(() => undefined);
        }
      }
      setClosing(false);
      setOpen(false);
      playButton.current?.focus({ preventScroll: true });
    };
    if (reduced()) {
      settle();
      return;
    }
    setClosing(true);
    const anim = el.animate(
      [frame(windowBox(), "0px"), frame(boxOf(card), RADIUS)],
      { duration: CLOSE_MS, easing: EASE, fill: "forwards" }
    );
    anim.onfinish = () => {
      settle();
      anim.cancel();
    };
  }, [closing]);

  // Grows the stage out of the card once it is laid over the window.
  useLayoutEffect(() => {
    const el = stage.current;
    const start = from.current;
    if (!(open && el && start) || reduced()) {
      return;
    }
    from.current = null;
    el.animate([frame(start, RADIUS), frame(windowBox(), "0px")], {
      duration: OPEN_MS,
      easing: EASE,
    });
    closeButton.current?.focus({ preventScroll: true });
  }, [open]);

  // While it is full screen: no page scroll behind it, Escape closes.
  useEffect(() => {
    if (!open) {
      return;
    }
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      const v = video.current;
      if (e.key === "Escape") {
        collapse();
      } else if (e.key === " " && v && e.target === document.body) {
        e.preventDefault();
        void (v.paused ? v.play() : v.pause());
      }
      wake();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = was;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(idleTimer.current);
    };
  }, [open, collapse, wake]);

  // In the card it loops muted, unless motion is to be kept still.
  useEffect(() => {
    const v = video.current;
    if (v && !reduced()) {
      void v.play().catch(() => undefined);
    }
  }, []);

  const toggle = () => {
    const v = video.current;
    if (v) {
      void (v.paused ? v.play() : v.pause());
    }
  };

  const toggleMute = () => {
    const v = video.current;
    if (v) {
      v.muted = !v.muted;
      setMuted(v.muted);
    }
  };

  return (
    <div
      className="guide-film"
      ref={slot}
      style={{ "--film-ratio": ratio } as CSSProperties}
    >
      <div
        className="guide-film__stage"
        data-closing={closing || undefined}
        data-idle={(open && idle && playing) || undefined}
        data-open={open || undefined}
        onPointerMove={open ? wake : undefined}
        ref={stage}
      >
        <video
          aria-label={name}
          className="guide-film__video"
          loop
          muted
          onClick={open ? toggle : undefined}
          onDurationChange={(e) => setDuration(e.currentTarget.duration)}
          onEnded={open ? collapse : undefined}
          onLoadedMetadata={(e) => {
            const { videoHeight: h, videoWidth: w } = e.currentTarget;
            if (w && h) {
              setRatio(w / h);
            }
          }}
          onPause={() => setPlaying(false)}
          onPlay={() => setPlaying(true)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          playsInline
          preload="metadata"
          ref={video}
          src={film.url}
        />
        {open ? (
          <FilmControls
            closeRef={closeButton}
            duration={duration}
            muted={muted}
            name={name}
            onClose={collapse}
            onSeek={(t) => {
              if (video.current) {
                video.current.currentTime = t;
              }
            }}
            onToggle={toggle}
            onToggleMute={toggleMute}
            playing={playing}
            time={time}
          />
        ) : (
          <button
            aria-label={`Play ${name}`}
            className="guide-film__play"
            data-tracking={tracking || undefined}
            onClick={expand}
            onPointerLeave={settleLabel}
            onPointerMove={follow}
            ref={playButton}
            type="button"
          >
            <span className="guide-film__play-label" ref={label}>
              Play reel
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
