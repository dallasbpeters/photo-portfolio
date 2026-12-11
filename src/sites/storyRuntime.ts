/**
 * The Story section's particle field (config/pageStory.ts), driven by scroll.
 *
 * Self-contained on purpose: the published page runs it from its source
 * (siteDocument.ts serializes it with toString), so it may not reference
 * anything outside its own body. The builder calls it directly.
 *
 * The section is tall (a screen per chapter); its stage sticks to the top
 * while the chapters scroll over it. How far the section has scrolled picks
 * the two chapters on either side, and each particle travels from its place
 * in one chapter's shape to its place in the next, a little after or before
 * its neighbours, so the field moves like a flock and not like a slide.
 */
export function runStory(section: HTMLElement): () => void {
  const canvas = section.querySelector<HTMLCanvasElement>(
    ".site-story__canvas"
  );
  const stage = section.querySelector<HTMLElement>(".site-story__stage");
  const ctx = canvas?.getContext("2d");
  if (!(canvas && stage && ctx)) {
    return () => undefined;
  }
  let config: {
    colors?: string[];
    count?: number;
    formations?: string[];
    logo?: string;
    words?: string[];
  } = {};
  try {
    config = JSON.parse(section.dataset.story ?? "{}");
  } catch {
    config = {};
  }
  const formations = config.formations?.length
    ? config.formations
    : ["scatter"];
  const words = config.words ?? [];
  const win = section.ownerDocument.defaultView ?? window;
  const reduced = win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;

  // A fixed seed: the same page draws the same field every time.
  let seed = 7;
  const random = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return (seed - 1) / 2_147_483_646;
  };

  let width = 0;
  let height = 0;
  let count = 0;
  let us = new Float32Array(0);
  let vs = new Float32Array(0);
  let ws = new Float32Array(0);
  // Where each particle is and how fast it moves: it is pulled toward its
  // place in the shape, swirls around it, and is pushed off by the pointer.
  let px = new Float32Array(0);
  let py = new Float32Array(0);
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);
  let placed = false;
  /** The particles in draw order, by color and brightness. */
  let batches: { alpha: number; color: number; items: Int32Array }[] = [];
  /** Each Word or Logo chapter's points, in stage pixels, by chapter. */
  let shapes: (Float32Array | null)[] = [];
  let logoImage: HTMLImageElement | null = null;
  let colors: string[] = [];

  /** [r, g, b, a] of a computed rgb() or rgba() color, or null. */
  const rgb = (value: string) => {
    // Inside the function: it runs from its own source on the published page.
    // biome-ignore lint/performance/useTopLevelRegex: must stay self-contained
    const m = value.match(/rgba?\(([^)]+)\)/);
    if (!m) {
      return null;
    }
    const [r, g, b, a = 1] = m[1]
      // biome-ignore lint/performance/useTopLevelRegex: must stay self-contained
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return [r, g, b, a];
  };
  const light = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255;
      return s <= 0.039_28 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** The color the section is painted on: its own, or the nearest behind it. */
  const ground = () => {
    for (let el: HTMLElement | null = section; el; el = el.parentElement) {
      const c = rgb(win.getComputedStyle(el).backgroundColor);
      if (c && c[3] > 0.5) {
        return c;
      }
    }
    return [255, 255, 255, 1];
  };
  // Words and particles in the page's text color would vanish on a ground
  // of the same darkness: then they take white, or near-black, instead.
  const keepReadable = () => {
    const ink = rgb(win.getComputedStyle(section).color);
    if (!ink) {
      return;
    }
    const back = light(ground());
    const fore = light(ink);
    const contrast =
      (Math.max(back, fore) + 0.05) / (Math.min(back, fore) + 0.05);
    if (contrast < 3) {
      section.style.color = back < 0.35 ? "#f4f6ff" : "#0b0d12";
    }
  };
  const readColors = () => {
    const own = (config.colors ?? []).filter(Boolean);
    keepReadable();
    colors = own.length ? own : [win.getComputedStyle(section).color];
  };

  /** Points inside a drawn word or picture, sampled from its pixels. */
  const sample = (paint: (c: CanvasRenderingContext2D) => boolean) => {
    const off = section.ownerDocument.createElement("canvas");
    const scale = Math.min(1, 900 / Math.max(width, 1));
    off.width = Math.max(1, Math.round(width * scale));
    off.height = Math.max(1, Math.round(height * scale));
    const c = off.getContext("2d", { willReadFrequently: true });
    if (!(c && paint(c))) {
      return null;
    }
    let data: Uint8ClampedArray;
    try {
      ({ data } = c.getImageData(0, 0, off.width, off.height));
    } catch {
      // A picture from another site can't be read back.
      return null;
    }
    const found: number[] = [];
    const step = Math.max(
      1,
      Math.round(Math.sqrt((off.width * off.height) / 24_000))
    );
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 128) {
          // A little off the grid, so the shape reads as dust, not a screen.
          found.push(
            (x + (random() - 0.5) * step) / scale,
            (y + (random() - 0.5) * step) / scale
          );
        }
      }
    }
    if (found.length < 20) {
      return null;
    }
    // Shuffled, so particle i lands anywhere in the shape, not in a row.
    const points = new Float32Array(found);
    for (let i = points.length / 2 - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const [x, y] = [points[i * 2], points[i * 2 + 1]];
      points[i * 2] = points[j * 2];
      points[i * 2 + 1] = points[j * 2 + 1];
      points[j * 2] = x;
      points[j * 2 + 1] = y;
    }
    return points;
  };

  const wordShape = (word: string) =>
    sample((c) => {
      const text = word.trim() || "Story";
      const w = c.canvas.width;
      const h = c.canvas.height;
      let size = h * 0.4;
      c.font = `800 ${size}px system-ui, sans-serif`;
      const fit = (w * 0.82) / Math.max(1, c.measureText(text).width);
      size = Math.min(size, size * fit);
      c.font = `800 ${size}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#000";
      c.fillText(text, w / 2, h / 2);
      return true;
    });

  const logoShape = () =>
    sample((c) => {
      const img = logoImage;
      if (!(img?.complete && img.naturalWidth)) {
        return false;
      }
      const w = c.canvas.width;
      const h = c.canvas.height;
      const s = Math.min(
        (w * 0.7) / img.naturalWidth,
        (h * 0.45) / img.naturalHeight
      );
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return true;
    });

  const buildShapes = () => {
    shapes = formations.map((f, i) => {
      if (f === "logo") {
        return logoShape() ?? wordShape(words[i] ?? "");
      }
      return f === "word" ? wordShape(words[i] ?? "") : null;
    });
  };

  /** Near particles brighter, far ones dim: three layers per color. */
  const LAYERS = [0.32, 0.6, 0.95];
  const batchParticles = () => {
    const lists = colors.flatMap((_, c) =>
      LAYERS.map((alpha) => ({ alpha, color: c, items: [] as number[] }))
    );
    for (let i = 0; i < count; i += 1) {
      const layer = Math.min(
        LAYERS.length - 1,
        Math.floor(vs[i] * LAYERS.length)
      );
      lists[(i % colors.length) * LAYERS.length + layer]?.items.push(i);
    }
    batches = lists.map((l) => ({ ...l, items: Int32Array.from(l.items) }));
  };

  const resize = () => {
    const rect = stage.getBoundingClientRect();
    // At most 1.5x on a Retina screen: the dots stay crisp, and each frame
    // fills about half the pixels that 2x did.
    const dpr = Math.min(1.5, win.devicePixelRatio || 1);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Fewer particles on a small screen: as dense, and lighter to draw.
    let share = 1;
    if (width < 640) {
      share = 0.35;
    } else if (width < 1024) {
      share = 0.65;
    }
    const next = Math.round((config.count ?? 3000) * share);
    if (next !== count) {
      count = next;
      seed = 7;
      us = new Float32Array(count);
      vs = new Float32Array(count);
      ws = new Float32Array(count);
      for (let i = 0; i < count; i += 1) {
        us[i] = random();
        vs[i] = random();
        ws[i] = random();
      }
      px = new Float32Array(count);
      py = new Float32Array(count);
      vx = new Float32Array(count);
      vy = new Float32Array(count);
      placed = false;
    }
    readColors();
    buildShapes();
    batchParticles();
  };

  const out = [0, 0];
  /** Where particle i sits in chapter k's shape at time t (seconds). */
  const place = (k: number, i: number, t: number) => {
    const u = us[i];
    const v = vs[i];
    const w = ws[i];
    const f = formations[k] ?? "scatter";
    const m = Math.min(width, height);
    const cx = width / 2;
    const cy = height / 2;
    const shape = shapes[k];
    if (shape) {
      const n = shape.length / 2;
      const j = i % n;
      out[0] = shape[j * 2] + Math.sin(t * 1.3 + w * TAU) * 1.2;
      out[1] = shape[j * 2 + 1] + Math.cos(t * 1.1 + u * TAU) * 1.2;
      return out;
    }
    if (f === "threads") {
      const lines = 9;
      const line = i % lines;
      // Each particle flows along its thread, never still.
      const x = ((u + t * 0.02 * (0.5 + w)) % 1) * width;
      const row = (line + 0.5) / lines;
      const wave =
        Math.sin(u * TAU * 1.4 + line * 0.8 + t * 0.35) * height * 0.05 +
        Math.sin(u * TAU * 3.1 - t * 0.2 + line) * height * 0.015;
      out[0] = x;
      out[1] = height * (0.18 + row * 0.64) + wave + (v - 0.5) * 3;
      return out;
    }
    if (f === "stream") {
      const x = (u + t * 0.03 * (0.6 + w)) % 1;
      const spread = (v - 0.5) * (v - 0.5) * 4 * Math.sign(v - 0.5);
      out[0] = x * width;
      out[1] =
        cy +
        spread * height * 0.28 +
        Math.sin(x * TAU * 1.2 + t * 0.5) * height * 0.08;
      return out;
    }
    if (f === "knot") {
      // A trefoil knot, turning slowly, with a little thickness.
      const a = u * TAU;
      const r = Math.cos(3 * a) + 2.2;
      const turn = t * 0.25;
      const x3 = r * Math.cos(2 * a);
      const y3 = r * Math.sin(2 * a);
      const z3 = -Math.sin(3 * a);
      const x = x3 * Math.cos(turn) + z3 * Math.sin(turn) * 1.5;
      const s = m * 0.14;
      out[0] = cx + x * s + (v - 0.5) * m * 0.04;
      out[1] = cy + y3 * s + (w - 0.5) * m * 0.04;
      return out;
    }
    // Scatter: everywhere, drifting.
    out[0] = u * width + Math.sin(t * 0.3 + w * TAU) * 14;
    out[1] = v * height + Math.cos(t * 0.27 + u * TAU) * 14;
    return out;
  };

  const smooth = (x: number) => {
    const c = Math.min(1, Math.max(0, x));
    return c * c * (3 - 2 * c);
  };

  /** How far through the chapters the reader is: 0 to chapters - 1. */
  // Chapters may be any height: the shape belongs to the chapter whose
  // middle is at the middle of the screen, and changes between two middles.
  // Measured only after a scroll or a resize: between them the reader is
  // where they were, and the frame needs no layout read at all.
  let measured = 0;
  let stale = true;
  const progress = () => {
    if (!stale) {
      return measured;
    }
    stale = false;
    measured = measureProgress();
    return measured;
  };
  const measureProgress = () => {
    const chapters = Array.from(
      section.querySelectorAll<HTMLElement>(".site-story__chapter")
    );
    const last = Math.min(chapters.length, formations.length) - 1;
    if (last < 1) {
      return 0;
    }
    const pinned = stage.getBoundingClientRect();
    const mid = pinned.top + pinned.height / 2;
    const centers = chapters.slice(0, last + 1).map((c) => {
      const r = c.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    if (mid <= centers[0]) {
      return 0;
    }
    for (let k = 0; k < last; k += 1) {
      if (mid <= centers[k + 1]) {
        return k + (mid - centers[k]) / (centers[k + 1] - centers[k] || 1);
      }
    }
    return last;
  };

  let frame = 0;
  let visible = false;
  const started = win.performance.now();
  let last = started;
  // The pointer, in the field's own pixels; far away when it is not over it.
  const pointer = { x: -1e5, y: -1e5 };
  /** A small share of the particles stays loose dust around the shapes. */
  const DUST = 0.06;
  /** In a word or logo: the dust's share, and how far each circles. */
  const SHAPE_DUST = 0.02;
  const SHAPE_SWIRL = 0.25;
  const SHAPE_GROW = 0.45;
  /** How much of its speed a particle keeps each frame: loose, in a shape. */
  const LOOSE_DAMPING = 0.9;
  const SHAPE_DAMPING = 0.83;
  const target = [0, 0];
  /** Where particle i belongs now: its shape's place, swirling. */
  const aim = (i: number, from: number, to: number, mix: number, t: number) => {
    // A word or logo is drawn densely: almost every particle in its shape,
    // circling close, so its letters read solid.
    const shaped = Boolean(shapes[mix < 0.5 ? from : to]);
    if (ws[i] < (shaped ? SHAPE_DUST : DUST)) {
      // Dust drifts across the whole field on its own.
      const span = width + 40;
      target[0] = ((us[i] * span + t * (6 + 14 * vs[i])) % span) - 20;
      target[1] = vs[i] * height + Math.sin(t * 0.3 + us[i] * 12) * 30;
      return;
    }
    // Each particle leaves a little before or after its neighbours.
    const own = to === from ? 0 : smooth(mix * 1.5 - ws[i] * 0.5);
    const [ax, ay] = place(from, i, t);
    let x = ax;
    let y = ay;
    if (own > 0) {
      const [bx, by] = place(to, i, t);
      x = ax + (bx - ax) * own;
      y = ay + (by - ay) * own;
    }
    // Never still: every particle circles its place a little.
    // A swarm: each circles its place quickly, on its own path, in its band.
    const swirl = reduced ? 0 : (2 + 6 * ws[i]) * (shaped ? SHAPE_SWIRL : 1);
    const pace = 1.1 + ws[i];
    target[0] = x + Math.sin(t * pace + us[i] * 31) * swirl;
    target[1] = y + Math.cos(t * pace * 0.9 + vs[i] * 29) * swirl * 0.6;
  };
  /** One particle's step: a spring to its place, pushed off by the pointer. */
  const move = (i: number, dt: number, damping: number, reach: number) => {
    // Pulled toward its place, like a spring.
    vx[i] = (vx[i] + (target[0] - px[i]) * 38 * dt) * damping;
    vy[i] = (vy[i] + (target[1] - py[i]) * 38 * dt) * damping;
    // Pushed away from the pointer, harder the nearer it is.
    const dx = px[i] - pointer.x;
    const dy = py[i] - pointer.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < reach * reach && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const push = (1 - d / reach) ** 2 * 5200 * dt;
      vx[i] += (dx / d) * push;
      vy[i] += (dy / d) * push;
    }
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
  };
  /** How far a word or logo has formed (0 to 1): its dots grow with it. */
  const shapeIn = (from: number, to: number, mix: number) =>
    (shapes[from] ? 1 - mix : 0) + (shapes[to] && to !== from ? mix : 0);
  const draw = () => {
    frame = 0;
    const now = win.performance.now();
    const t = reduced ? 0 : (now - started) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const p = progress();
    const from = Math.min(formations.length - 1, Math.floor(p));
    const to = Math.min(formations.length - 1, from + 1);
    // The change happens mid-scroll between chapters, each chapter held around it.
    const mix = smooth((p - from - 0.2) / 0.6);
    const reach = Math.max(90, Math.min(width, height) * 0.16);
    const grown = shapeIn(from, to, mix);
    // Loose, the swarm springs and sways; forming a word or logo, it settles
    // without overshoot (about critically damped for the spring's pull of 38:
    // 0.83 a frame overshoots by 0.01px), so the shape glides in, no bounce.
    const settle = LOOSE_DAMPING + (SHAPE_DAMPING - LOOSE_DAMPING) * grown;
    const damping = settle ** (dt * 60);
    for (let i = 0; i < count; i += 1) {
      aim(i, from, to, mix, t);
      if (!placed || reduced) {
        px[i] = target[0];
        py[i] = target[1];
        continue;
      }
      move(i, dt, damping, reach);
    }
    placed = true;
    ctx.clearRect(0, 0, width, height);
    // Fine dots, about a pixel, as in Skein; a word or logo grows to its
    // denser dots as it forms, so its letters read solid.
    const dot = (width < 640 ? 1.5 : 1.4) * (1 + SHAPE_GROW * grown);
    for (const batch of batches) {
      ctx.fillStyle = colors[batch.color] ?? colors[0];
      ctx.globalAlpha = batch.alpha;
      // The brighter layer is also the larger: it reads as nearer.
      const fine = 0.7 + 0.3 * batch.alpha;
      const size = dot * (fine + (0.7 + batch.alpha - fine) * grown);
      for (const i of batch.items) {
        ctx.fillRect(px[i], py[i], size, size);
      }
    }
    ctx.globalAlpha = 1;
    if (visible && !reduced) {
      frame = win.requestAnimationFrame(draw);
    }
  };
  const request = () => {
    stale = true;
    if (!frame) {
      frame = win.requestAnimationFrame(draw);
    }
  };

  resize();
  if (config.logo && formations.includes("logo")) {
    logoImage = new win.Image();
    logoImage.crossOrigin = "anonymous";
    logoImage.onload = () => {
      buildShapes();
      request();
    };
    logoImage.src = config.logo;
  }
  const sized = new win.ResizeObserver(() => {
    resize();
    request();
  });
  sized.observe(stage);
  const seen = new win.IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) {
      request();
    }
  });
  seen.observe(section);
  // The pointer pushes particles aside wherever it is over the field.
  const onPointer = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  };
  const onLeave = () => {
    pointer.x = -1e5;
    pointer.y = -1e5;
  };
  section.ownerDocument.addEventListener("pointermove", onPointer, {
    passive: true,
  });
  section.ownerDocument.addEventListener("pointerleave", onLeave);
  // Any scroller: the page, or the builder's canvas.
  const onScroll = () => request();
  section.ownerDocument.addEventListener("scroll", onScroll, {
    capture: true,
    passive: true,
  });
  request();
  return () => {
    sized.disconnect();
    seen.disconnect();
    section.ownerDocument.removeEventListener("scroll", onScroll, {
      capture: true,
    });
    section.ownerDocument.removeEventListener("pointermove", onPointer);
    section.ownerDocument.removeEventListener("pointerleave", onLeave);
    if (frame) {
      win.cancelAnimationFrame(frame);
    }
  };
}
