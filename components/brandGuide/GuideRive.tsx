import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { KitMotion, KitRive } from "../../config/kitMotion";
import {
  loadRive,
  loadRiveFile,
  type RivePlayer,
  setRiveColor,
  stateMachineOf,
} from "../../lib/riveRuntime";
import "./GuideRive.css";

/**
 * One of the kit's Rive animations, played by the guide itself: the wide
 * artboard, or the narrow one where there is little room. It loads when it
 * comes near the screen, stops while it is out of view, and waits for Play
 * when the reader has asked for less motion. The file and a still of the
 * moment on screen can be saved.
 */

/** Narrower than this, the narrow artboard is shown. */
const NARROW = 400;

const wantsLessMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Reads what is in the file, with a canvas nobody sees. */
const machineFor = async (
  buffer: ArrayBuffer,
  artboard: string,
  wanted?: string
): Promise<string | null> => {
  const rive = await loadRive();
  return await new Promise((resolve, reject) => {
    const probe = new rive.Rive({
      autoplay: false,
      buffer,
      canvas: document.createElement("canvas"),
      onLoad: () => {
        const name = stateMachineOf(probe.contents, artboard, wanted);
        probe.cleanup();
        resolve(name);
      },
      onLoadError: () =>
        reject(new Error("This file isn't one Rive can play.")),
    });
  });
};

/** Starts the artboard on the canvas; the returned function ends it. */
const startPlayer = (
  canvas: HTMLCanvasElement,
  url: string,
  artboard: string,
  settings: KitRive,
  on: { fail: (message: string) => void; ready: (player: RivePlayer) => void }
) => {
  let ended = false;
  let player: RivePlayer | null = null;
  const resize = new ResizeObserver(() =>
    player?.resizeDrawingSurfaceToCanvas()
  );
  const start = async () => {
    const [rive, buffer] = await Promise.all([loadRive(), loadRiveFile(url)]);
    const machine = await machineFor(buffer, artboard, settings.stateMachine);
    if (ended) {
      return;
    }
    if (machine === null) {
      throw new Error(`This file has no artboard called ${artboard}.`);
    }
    const made = new rive.Rive({
      artboard,
      autoBind: true,
      autoplay: true,
      buffer,
      canvas,
      layout: new rive.Layout({
        alignment: rive.Alignment.Center,
        fit: rive.Fit.Contain,
      }),
      onLoad: () => {
        if (ended) {
          return;
        }
        made.resizeDrawingSurfaceToCanvas();
        if (settings.color) {
          setRiveColor(made, ["featureColor", "glowColor"], settings.color);
        }
        if (settings.background) {
          setRiveColor(made, ["backgroundColor"], settings.background);
        }
        on.ready(made);
      },
      onLoadError: () => on.fail("This animation didn't start."),
      stateMachine: machine || undefined,
    });
    player = made;
    resize.observe(canvas);
  };
  start().catch((e: unknown) => {
    if (!ended) {
      on.fail(e instanceof Error ? e.message : "This animation didn't start.");
    }
  });
  return () => {
    ended = true;
    resize.disconnect();
    player?.cleanup();
  };
};

const NOT_WORD = /[^a-z0-9]+/g;

const saveStill = (canvas: HTMLCanvasElement | null, name: string) => {
  canvas?.toBlob((blob) => {
    if (!blob) {
      toast.error("Couldn't save the still.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name.toLowerCase().replace(NOT_WORD, "-") || "still"}.png`;
    link.click();
    URL.revokeObjectURL(url);
  }, "image/png");
};

export function GuideRive({
  motion,
  rive,
}: {
  motion: KitMotion;
  rive: KitRive;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [playing, setPlaying] = useState(() => !wantsLessMotion());
  const [player, setPlayer] = useState<RivePlayer | null>(null);
  const [problem, setProblem] = useState("");
  const { phone } = rive;
  const artboard = narrow && phone ? phone : rive.artboard;

  useEffect(() => {
    const node = box.current;
    if (!node) {
      return;
    }
    const watch = new IntersectionObserver(
      ([entry]) => {
        setSeen(entry?.isIntersecting ?? false);
        setNear((was) => was || (entry?.isIntersecting ?? false));
      },
      { rootMargin: "200px" }
    );
    const size = new ResizeObserver(() => setNarrow(node.offsetWidth < NARROW));
    watch.observe(node);
    size.observe(node);
    return () => {
      watch.disconnect();
      size.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!(near && canvas.current)) {
      return;
    }
    setProblem("");
    const end = startPlayer(canvas.current, motion.url, artboard, rive, {
      fail: setProblem,
      ready: setPlayer,
    });
    return () => {
      setPlayer(null);
      end();
    };
  }, [near, motion.url, artboard, rive]);

  useEffect(() => {
    if (playing && seen) {
      player?.play();
    } else {
      player?.pause();
    }
  }, [player, playing, seen]);

  const name = motion.label || "Animation";
  return (
    <div className="guide-rive">
      <div
        className={
          artboard === phone
            ? "guide-rive__stage guide-rive__stage--phone"
            : "guide-rive__stage"
        }
        ref={box}
        style={{ background: rive.background }}
      >
        <canvas
          aria-label={motion.note || name}
          className="guide-rive__canvas"
          ref={canvas}
          role="img"
        />
        {problem ? <p className="guide-rive__problem">{problem}</p> : null}
      </div>
      <div className="guide-rive__actions">
        <button
          className="guide-btn"
          disabled={!player}
          onClick={() => setPlaying((was) => !was)}
          type="button"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button
          className="guide-btn"
          disabled={!player}
          onClick={() => saveStill(canvas.current, name)}
          type="button"
        >
          Save a still
        </button>
        <a className="guide-btn" download href={rive.file ?? motion.url}>
          Download .riv
        </a>
      </div>
    </div>
  );
}
