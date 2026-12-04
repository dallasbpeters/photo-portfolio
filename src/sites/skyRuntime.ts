/**
 * The Sky section's sky (config/pageSky.ts): a gradient, clouds at several
 * depths drifting across it and rising as the page scrolls, stars at night.
 *
 * Self-contained on purpose: the published page runs it from its source
 * (siteDocument.ts serializes it with toString), so it may not reference
 * anything outside its own body. The builder calls it directly.
 */
export function runSky(section: HTMLElement): () => void {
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
  let time = config.time ?? "day";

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
    // The tint takes the cloud's own shape only.
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = tint;
    c.fillRect(0, 0, off.width, off.height);
    tinted.set(key, off);
    return off;
  };

  const count = Math.max(0, config.count ?? 14);
  /** Each cloud: which picture, how far back (0 far, 1 near), where it starts. */
  const clouds = Array.from({ length: count }, () => ({
    depth: 0.25 + random() * 0.75,
    k: Math.floor(random() * Math.max(1, pictures.length)),
    x: random(),
    y: random(),
  })).sort((a, b) => a.depth - b.depth);
  const stars = Array.from({ length: 140 }, () => ({
    phase: random() * Math.PI * 2,
    r: 0.4 + random() * 1.1,
    x: random(),
    y: random() * 0.8,
  }));

  let width = 0;
  let height = 0;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, win.devicePixelRatio || 1);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  /** How far the page has scrolled: the window's, or the builder's box. */
  const scrolled = () =>
    win.getComputedStyle(section).position === "fixed"
      ? win.scrollY
      : Math.max(0, -section.getBoundingClientRect().top);

  const started = win.performance.now();
  let frame = 0;
  let visible = true;
  const draw = () => {
    frame = 0;
    const t = reduced ? 0 : (win.performance.now() - started) / 1000;
    const look = looks[time] ?? looks.day;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    const stops = look?.stops ?? ["#0f4fd8", "#a9dcff"];
    stops.forEach((color, i) => {
      sky.addColorStop(i / Math.max(1, stops.length - 1), color);
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    if (look?.stars) {
      ctx.fillStyle = "#ffffff";
      for (const s of stars) {
        ctx.globalAlpha =
          0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.phase));
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const scroll = scrolled();
    // Clouds recycle through a field taller than the screen as they rise.
    const field = height * 1.8;
    const scale = Math.min(1.3, Math.max(0.55, width / 1440));
    for (const cloud of clouds) {
      const sprite = spriteOf(cloud.k);
      if (!sprite) {
        continue;
      }
      const w =
        width * 0.34 * cloud.depth * ((config.size ?? 100) / 100) * scale + 40;
      const h = (w * sprite.height) / Math.max(1, sprite.width);
      const drift = t * 9 * cloud.depth * ((config.speed ?? 100) / 100);
      const span = width + w;
      const x = ((((cloud.x * span + drift) % span) + span) % span) - w;
      const rise =
        scroll * 0.45 * cloud.depth * ((config.parallax ?? 100) / 100);
      const y = ((((cloud.y * field - rise) % field) + field) % field) - h;
      ctx.globalAlpha = 0.5 + 0.5 * cloud.depth;
      ctx.drawImage(sprite, x, y, w, h);
    }
    ctx.globalAlpha = 1;
    if (visible && !reduced) {
      frame = win.requestAnimationFrame(draw);
    }
  };
  const request = () => {
    if (!frame) {
      frame = win.requestAnimationFrame(draw);
    }
  };

  // A visitor's switch between the times of day, when the page has one.
  const buttons = Array.from(
    doc.querySelectorAll<HTMLButtonElement>("[data-sky-time]")
  );
  const pick = (next: string) => {
    time = next;
    for (const b of buttons) {
      b.setAttribute("aria-pressed", String(b.dataset.skyTime === next));
    }
    request();
  };
  const onPick = (event: Event) => {
    const b = (event.currentTarget as HTMLElement | null)?.dataset.skyTime;
    if (b) {
      pick(b);
    }
  };
  for (const b of buttons) {
    b.addEventListener("click", onPick);
  }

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
    for (const b of buttons) {
      b.removeEventListener("click", onPick);
    }
    if (frame) {
      win.cancelAnimationFrame(frame);
    }
  };
}
