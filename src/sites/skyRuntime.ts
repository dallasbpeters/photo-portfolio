/**
 * The Sky section's sky (config/pageSky.ts): a gradient, clouds at several
 * depths drifting across it and rising as the page scrolls, stars at night.
 *
 * Self-contained on purpose: the published page runs it from its source
 * (siteDocument.ts serializes it with toString), so it may not reference
 * anything outside its own body. The builder calls it directly.
 */
export function runSky(section: HTMLElement): () => void {
  // Everything it uses is inside it: a published page runs a copy of its
  // text (siteDocument.ts), which can't see this file's other names.
  const TIMES = ["dawn", "day", "dusk", "night"];
  /**
   * The time of day on the visitor's clock (their own time zone): dawn
   * from 5, day from 8, dusk from 17, night from 20.
   */
  const localTime = (now: Date): string => {
    const hour = now.getHours();
    if (hour >= 5 && hour < 8) {
      return "dawn";
    }
    if (hour >= 8 && hour < 17) {
      return "day";
    }
    return hour >= 17 && hour < 20 ? "dusk" : "night";
  };
  const canvas = section.querySelector<HTMLCanvasElement>(".site-sky__canvas");
  const ctx = canvas?.getContext("2d");
  if (!(canvas && ctx)) {
    return () => undefined;
  }
  interface Look {
    stars: boolean;
    stops: string[];
    tint: string;
  }
  let config: {
    count?: number;
    images?: string[];
    looks?: Record<string, Look>;
    parallax?: number;
    size?: number;
    speed?: number;
    time?: string;
    /** Start at the visitor's own time of day, by their clock. */
    local?: boolean;
    /** The section's own fill or picture shows behind the clouds. */
    ownGround?: boolean;
  } = {};
  try {
    config = JSON.parse(section.dataset.sky ?? "{}");
  } catch {
    config = {};
  }
  const win = section.ownerDocument.defaultView ?? window;
  const doc = section.ownerDocument;
  const reduced = win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const looks = config.looks ?? {};
  let time = config.local ? localTime(new win.Date()) : (config.time ?? "day");

  // A fixed seed: the same page draws the same sky every time.
  let seed = 11;
  const random = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return (seed - 1) / 2_147_483_646;
  };

  const pictures = (config.images ?? []).map((src) => {
    const img = new win.Image();
    img.decoding = "async";
    img.src = src;
    return img;
  });
  /** Each picture tinted for the time of day, made once per time. */
  const tinted = new Map<string, HTMLCanvasElement | HTMLImageElement>();
  const spriteOf = (k: number) => {
    const img = pictures[k];
    if (!(img?.complete && img.naturalWidth)) {
      return null;
    }
    const tint = looks[time]?.tint ?? "";
    if (!tint) {
      return img;
    }
    const key = `${k}:${time}`;
    const made = tinted.get(key);
    if (made) {
      return made;
    }
    const off = doc.createElement("canvas");
    off.width = img.naturalWidth;
    off.height = img.naturalHeight;
    const c = off.getContext("2d");
    if (!c) {
      return img;
    }
    c.drawImage(img, 0, 0);
    c.fillStyle = tint;
    // biome-ignore lint/performance/useTopLevelRegex: self-contained (see top)
    if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(tint)) {
      // A solid color colors the cloud and keeps its light and shade:
      // multiplied over it, then cut back to the cloud's own shape.
      c.globalCompositeOperation = "multiply";
      c.fillRect(0, 0, off.width, off.height);
      c.globalCompositeOperation = "destination-in";
      c.drawImage(img, 0, 0);
    } else {
      // A see-through tint washes over the cloud's own shape only.
      c.globalCompositeOperation = "source-atop";
      c.fillRect(0, 0, off.width, off.height);
    }
    tinted.set(key, off);
    return off;
  };

  const count = Math.max(0, config.count ?? 14);
  // The clouds sit in a deep field ahead of the viewer, spread evenly from
  // near to far, and off the middle a little so the words stay clear.
  const NEAR = 0.22;
  const FAR = 3.4;
  /** Each cloud: which picture, where across and up, how far ahead. */
  const clouds = Array.from({ length: count }, (_, i) => {
    const side = random() < 0.5 ? -1 : 1;
    return {
      k: Math.floor(random() * Math.max(1, pictures.length)),
      x: side * (0.18 + random() * 1.05),
      y: (random() - 0.5) * 1.5,
      z: NEAR + ((i + random()) / Math.max(1, count)) * (FAR - NEAR),
    };
  });
  const stars = Array.from({ length: 140 }, () => ({
    phase: random() * Math.PI * 2,
    r: 0.4 + random() * 1.1,
    x: random(),
    y: random() * 0.8,
  }));

  let width = 0;
  let height = 0;
  /** Whether the sky is fixed to the window (a page) or scrolls in a box (the builder). */
  let fixed = false;
  /** The sky's gradient, made once per time of day and height. */
  let gradient: { fill: CanvasGradient; key: string } | null = null;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    // Drawn at the screen's own pixels, never doubled on a Retina screen:
    // the clouds are soft photographs and the sky a gradient, so 2x only
    // quadrupled the work of every frame without looking any sharper.
    const dpr = Math.min(1, win.devicePixelRatio || 1);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fixed = win.getComputedStyle(section).position === "fixed";
    gradient = null;
  };

  /** How far the page has scrolled: the window's, or the builder's box. */
  const scrolled = () =>
    fixed ? win.scrollY : Math.max(0, -section.getBoundingClientRect().top);

  const started = win.performance.now();
  /** Stars are drawn in this many batches of brightness. */
  const STAR_BANDS = 4;
  /** Between scrolls, a frame at most every this many ms (30 a second). */
  const IDLE_FRAME_MS = 32;
  let frame = 0;
  let visible = true;
  /** The sky itself: its gradient, and stars at night. */
  const paintSky = (t: number) => {
    const look = looks[time] ?? looks.day;
    if (config.ownGround) {
      // The section's fill or picture is the sky: only clouds go over it.
      ctx.clearRect(0, 0, width, height);
      return;
    }
    const key = `${time}:${height}`;
    if (gradient?.key !== key) {
      const fill = ctx.createLinearGradient(0, 0, 0, height);
      const stops = look?.stops ?? ["#0f4fd8", "#a9dcff"];
      stops.forEach((color, i) => {
        fill.addColorStop(i / Math.max(1, stops.length - 1), color);
      });
      gradient = { fill, key };
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = gradient.fill;
    ctx.fillRect(0, 0, width, height);
    if (look?.stars) {
      // Each star a small square, drawn in a few batches by brightness:
      // one fill per batch rather than a path and a fill per star.
      ctx.fillStyle = "#ffffff";
      for (let band = 0; band < STAR_BANDS; band += 1) {
        ctx.globalAlpha = 0.35 + (0.45 * (band + 0.5)) / STAR_BANDS;
        ctx.beginPath();
        for (const s of stars) {
          const glow = 0.5 + 0.5 * Math.sin(t * 1.4 + s.phase);
          if (
            Math.min(STAR_BANDS - 1, Math.floor(glow * STAR_BANDS)) === band
          ) {
            const d = s.r * 1.7;
            ctx.rect(s.x * width - d / 2, s.y * height - d / 2, d, d);
          }
        }
        ctx.fill();
      }
    }
  };

  /** The clouds, nearest last, where the scroll and the time put them. */
  const paintClouds = (t: number) => {
    // Scrolling flies the viewer forward through the clouds: each grows as
    // it comes near and slides out past the edges, then waits far ahead
    // again. They creep forward on their own, slowly, between scrolls.
    const screens = scrolled() / Math.max(1, height);
    const travel =
      screens * 0.9 * ((config.parallax ?? 100) / 100) +
      t * 0.025 * ((config.speed ?? 100) / 100);
    const range = FAR - NEAR;
    const base = width * 0.2 * ((config.size ?? 100) / 100);
    const placed = clouds
      .map((cloud) => ({
        cloud,
        z: NEAR + ((((cloud.z - NEAR - travel) % range) + range) % range),
      }))
      .sort((a, b) => b.z - a.z);
    for (const { cloud, z } of placed) {
      const sprite = spriteOf(cloud.k);
      if (!sprite) {
        continue;
      }
      const scale = 1 / z;
      const w = base * scale;
      const h = (w * sprite.height) / Math.max(1, sprite.width);
      const x = width / 2 + cloud.x * width * 0.5 * scale - w / 2;
      const y = height / 2 + cloud.y * height * 0.5 * scale - h / 2;
      // Faint far away, full in the middle distance, gone as it passes.
      const appear = Math.min(1, (FAR - z) / 0.9);
      const pass = Math.min(1, (z - NEAR) / 0.35);
      const alpha = Math.max(0, Math.min(appear, pass));
      if (alpha <= 0.01) {
        continue;
      }
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, x, y, w, h);
    }
  };

  /** Whether the page has scrolled (or changed) since the last frame. */
  let moved = true;
  let lastPaint = 0;
  const draw = (now: number) => {
    frame = 0;
    // Between scrolls the clouds only creep and the stars twinkle slowly:
    // 30 frames a second is enough then, and halves the work. A scroll
    // moves the clouds with it, so it is drawn on every frame.
    if (moved || now - lastPaint >= IDLE_FRAME_MS || reduced) {
      moved = false;
      lastPaint = now;
      const t = reduced ? 0 : (now - started) / 1000;
      paintSky(t);
      paintClouds(t);
      ctx.globalAlpha = 1;
    }
    if (visible && !reduced) {
      frame = win.requestAnimationFrame(draw);
    }
  };
  const request = () => {
    moved = true;
    if (!frame) {
      frame = win.requestAnimationFrame(draw);
    }
  };

  // A visitor's switch: one button that steps to the next time of day.
  const cycle = doc.querySelector<HTMLButtonElement>("[data-sky-cycle]");
  const show = () => {
    cycle?.setAttribute("data-sky-now", time);
    cycle?.setAttribute(
      "aria-label",
      `Time of day: ${time[0]?.toUpperCase()}${time.slice(1)}. Change it`
    );
  };
  const onCycle = () => {
    time = TIMES[(TIMES.indexOf(time) + 1) % TIMES.length] ?? "day";
    show();
    request();
  };
  show();
  cycle?.addEventListener("click", onCycle);

  resize();
  for (const img of pictures) {
    img.addEventListener("load", request);
  }
  const sized = new win.ResizeObserver(() => {
    resize();
    request();
  });
  sized.observe(canvas);
  const seen = new win.IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) {
      request();
    }
  });
  seen.observe(canvas);
  const onScroll = () => request();
  doc.addEventListener("scroll", onScroll, { capture: true, passive: true });
  request();
  return () => {
    sized.disconnect();
    seen.disconnect();
    doc.removeEventListener("scroll", onScroll, { capture: true });
    cycle?.removeEventListener("click", onCycle);
    if (frame) {
      win.cancelAnimationFrame(frame);
    }
  };
}
