/**
 * The animated viaskai logo, built from the kit's "[via]skai" SVG.
 *
 * Sequence (seconds):
 *   0.00-1.60  "via" is typed: a mint caret blinks, jumps after each letter, leaves
 *   1.50-2.96  "skai" is drawn on as an ink outline, one letter after another
 *   2.70-3.50  sky and drifting clouds fill "skai"; the outline fades
 *   3.30-4.10  "via" and "skai" slide apart; the brackets are drawn on in mint
 *   4.05-4.70  the brackets fill and their outline fades
 * Clouds keep drifting inside "skai" after the intro ends. Inline, in
 * <object> or <iframe>, the motion waits until half the logo is in view; in an
 * <img> no script can run, so it plays on load.
 *
 * Every size is read from the logo, so a redrawn logo animates the same way.
 * The logo must be nine paths: two brackets in one color, and seven letters
 * (v, i, a, s, k, a, i) in another.
 */
import { pathBox } from "./geometry.mjs";

const PATH = /<path\b[^>]*>/g;
const D = /\sd="([^"]+)"/;
const FILL = /\sfill="([^"]+)"/;
const VIEWBOX = /viewBox="([^"]+)"/;
const VIEWBOX_SEPARATOR = /[\s,]+/;

/** Far to near: [sprite, scale, height from the top of "skai", opacity, seconds, phase]. */
const CLOUDS = [
  ["cloud-sprite-2", 0.45, 0.03, 0.45, 150, 0.1],
  ["cloud-sprite-8", 0.42, 0.21, 0.45, 150, 0.6],
  ["cloud-sprite", 0.62, 0.08, 0.6, 100, 0.35],
  ["cloud-sprite-2", 0.65, 0.45, 0.6, 100, 0.85],
  ["cloud-sprite-8", 0.9, 0.39, 0.78, 64, 0.55],
];
const SPRITE_HEIGHTS = {
  "cloud-sprite": 212,
  "cloud-sprite-2": 132,
  "cloud-sprite-8": 187,
};
const SPRITE_WIDTH = 360;
/**
 * How tall "skai" was in the logo the clouds were sized for. The clouds are
 * scaled by the logo's own "skai" against this, so they look the same on a
 * logo drawn at any size (Logo Type draws at type size, not this one's).
 */
const CLOUD_SKAI_HEIGHT = 115;
/**
 * Smaller and brighter than in that logo: thin letters (a cursive skai)
 * show only slivers of a big cloud, and the sprites blur when stretched,
 * so the clouds are drawn at this share of their size, a little more opaque.
 */
const CLOUD_SIZE = 0.6;
const CLOUD_LIFT = 0.3;
const DRAW_DELAYS = [1.5, 1.72, 1.94, 2.16];
/** How far the words slide apart, and the outlines' width, at that size. */
const SLIDE = 18;
/** The outline's visible width at that size (the outer half of a stroke). */
const LINE = 0.8;

const r = (n) => Math.round(n * 10) / 10;

/** The logo's paths, split into brackets, "via" and "skai". */
export const logoParts = (svg) => {
  const paths = [...svg.matchAll(PATH)].map(([tag]) => ({
    d: tag.match(D)?.[1] ?? "",
    fill: (tag.match(FILL)?.[1] ?? "#000000").toLowerCase(),
  }));
  if (svg.includes("transform=")) {
    throw new Error("The logo has a transform; flatten it before export");
  }
  const counts = new Map();
  for (const { fill } of paths) {
    counts.set(fill, (counts.get(fill) ?? 0) + 1);
  }
  const ink = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const letters = paths
    .filter((p) => p.fill === ink)
    .map((p) => ({ ...p, box: pathBox(p.d) }))
    .sort((a, b) => a.box.minX - b.box.minX);
  const brackets = paths
    .filter((p) => p.fill !== ink)
    .map((p) => ({ ...p, box: pathBox(p.d) }))
    .sort((a, b) => a.box.minX - b.box.minX);
  if (paths.length !== 9 || letters.length !== 7 || brackets.length !== 2) {
    throw new Error(
      `Expected 2 bracket paths and 7 letter paths, found ${brackets.length} and ${letters.length}`
    );
  }
  const viewBox = svg
    .match(VIEWBOX)?.[1]
    .trim()
    .split(VIEWBOX_SEPARATOR)
    .map(Number);
  if (viewBox?.length !== 4 || viewBox.some(Number.isNaN)) {
    throw new Error("The logo has no viewBox");
  }
  return {
    brackets,
    ink,
    mint: brackets[0].fill,
    skai: letters.slice(3),
    via: letters.slice(0, 3),
    viewBox,
  };
};

const union = (parts) => ({
  maxX: Math.max(...parts.map((p) => p.box.maxX)),
  maxY: Math.max(...parts.map((p) => p.box.maxY)),
  minX: Math.min(...parts.map((p) => p.box.minX)),
  minY: Math.min(...parts.map((p) => p.box.minY)),
});

const IN_VIEW = `<script><![CDATA[
(function () {
  var me = document.currentScript;
  var svg = (me && me.closest && me.closest("svg")) || document.documentElement;
  if (!svg || svg.classList.contains("vsk-bound") || !("IntersectionObserver" in window)) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  svg.classList.add("vsk-bound", "vsk-wait");
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { svg.classList.remove("vsk-wait"); io.disconnect(); }
    });
  }, { threshold: 0.5 });
  io.observe(svg);
})();
]]></script>`;

const WHITE = "#ffffff";
const VSK_NAME = /\bvsk-/g;
const SPRITE_SLOT = /@@sprite:([\w-]+)@@/g;

/** A short mark for a logo, the same for the same logo. */
const markOf = (text) => {
  let h = 5381;
  for (let n = 0; n < text.length; n += 1) {
    h = (h * 33 + text.charCodeAt(n)) % 2_147_483_647;
  }
  return h.toString(36);
};

/** Whether an SVG is this animated logo (built before or after the marks). */
export const isReveal = (svg) =>
  svg.includes("data-viaskai-reveal") || svg.includes("vsk-sky");

/**
 * The animated SVG. `sprites` maps each cloud sprite's name to a data: URI.
 * `tone: "white"` is for dark grounds: the letters are white; the mint
 * brackets and caret, and the blue sky and clouds in "skai", stay as they are.
 */
export const buildReveal = (logoSvg, sprites, { tone } = {}) => {
  const parts = logoParts(logoSvg);
  const white = tone === "white";
  const { brackets, skai, via, viewBox } = parts;
  const ink = white ? WHITE : parts.ink;
  const { mint } = parts;
  const skyTop = "#1c3fb8";
  const skyBottom = "#2a7fd0";
  const [vx, vy, vw, vh] = viewBox;
  const viaBox = union(via);
  const skaiBox = union(skai);
  const skaiH = skaiBox.maxY - skaiBox.minY;
  // Every fixed size below (the caret, the outlines, the slide) was set for
  // the logo the clouds were sized for; k scales it to this logo's size.
  const k = skaiH / CLOUD_SKAI_HEIGHT;
  // The words start pushed together and slide apart, never so far that they
  // cross: at most 40% of the room between them.
  const room = Math.max(0, skaiBox.minX - viaBox.maxX);
  const slide = r(Math.min(SLIDE * k, room * 0.4));
  // Twice the visible width: the inner half is masked away (outsideOnly).
  const line = r(LINE * 2 * k * 100) / 100;

  // The caret starts just left of the "v" and jumps past each letter.
  const caretX = r(via[0].box.minX - 12 * k);
  const steps = via.map((l) => r(l.box.maxX + 4 * k - caretX));
  const caretY = r(viaBox.minY - 10 * k);
  const caretH = r(viaBox.maxY - viaBox.minY + 20 * k);
  const caretW = r(6 * k);

  const spriteDefs = Object.entries(SPRITE_HEIGHTS)
    .map(
      ([name, h]) =>
        // A symbol, so each cloud is drawn at its own size (width/height on
        // its <use>), not drawn small and scaled: a scaled picture is
        // rasterised small and blown up, blocky, with its clear edges green.
        `    <symbol id="vsk-${name}" viewBox="0 0 ${SPRITE_WIDTH} ${h}" preserveAspectRatio="none"><image href="@@sprite:${name}@@" x="0" y="0" width="${SPRITE_WIDTH}" height="${h}"/></symbol>`
    )
    .join("\n");

  const fit = (skaiH / CLOUD_SKAI_HEIGHT) * CLOUD_SIZE;
  const cloudTags = CLOUDS.map(([name, size, at, opacity, seconds, phase]) => {
    const scale = r(size * fit * 1000) / 1000;
    const w = SPRITE_WIDTH * scale;
    const start = skaiBox.minX - w; // right edge just left of the "s"
    const travel = skaiBox.maxX + 6 * k - start; // until the left edge clears the "i"
    const y = skaiBox.minY + at * skaiH;
    const h = SPRITE_HEIGHTS[name] * scale;
    return `      <use class="vsk-cloud" href="#vsk-${name}" x="${Math.round(start)}" y="${Math.round(y)}" width="${r(w)}" height="${r(h)}" style="opacity:${r(Math.min(1, opacity + CLOUD_LIFT))};--travel:${Math.round(travel)}px;animation-duration:${seconds}s;animation-delay:-${r(seconds * phase)}s"/>`;
  }).join("\n");

  const [bl, br] = brackets;
  const [v, i, a] = via;
  const sky = {
    h: r(skaiH + 10 * k),
    w: r(skaiBox.maxX - skaiBox.minX + 10 * k),
    x: r(skaiBox.minX - 5 * k),
    y: r(skaiBox.minY - 5 * k),
  };

  // An outline only outside the shapes' union: where letters touch or a
  // bracket's parts overlap, no line crosses the inside.
  const outsideOnly = (id, shapes) =>
    `    <mask id="${id}" maskUnits="userSpaceOnUse" x="${r(vx - vw)}" y="${r(vy - vh)}" width="${r(vw * 3)}" height="${r(vh * 3)}">
      <rect x="${r(vx - vw)}" y="${r(vy - vh)}" width="${r(vw * 3)}" height="${r(vh * 3)}" fill="#fff"/>
${shapes.map((l) => `      <path d="${l.d}" fill="#000"/>`).join("\n")}
    </mask>`;

  const built = `<svg xmlns="http://www.w3.org/2000/svg" class="vsk" data-viaskai-reveal="" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}" role="img" aria-label="viaskai">
  <title>viaskai</title>
  <defs>
${spriteDefs}
    <linearGradient id="vsk-sky" x1="0" y1="${r(skaiBox.minY)}" x2="0" y2="${r(skaiBox.maxY)}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${skyTop}"/>
      <stop offset="1" stop-color="${skyBottom}"/>
    </linearGradient>
    <clipPath id="vsk-skai-clip">
${skai.map((l) => `      <path d="${l.d}"/>`).join("\n")}
    </clipPath>
${outsideOnly("vsk-skai-out", skai)}
${outsideOnly("vsk-bracket-out", brackets)}
  </defs>
  <style>
    /* Built by scripts/viaskai-logo from the brand kit's logo. Do not edit. */
    /* Every name starts with vsk- so the logo can sit inline in a page safely. */
    .vsk-wait, .vsk-wait * { animation-play-state: paused !important; }
    /* typing */
    .vsk-key { animation: vsk-key .01s linear both; }
    @keyframes vsk-key { from { opacity: 0; } to { opacity: 1; } }
    .vsk-caret { opacity: 0; animation: vsk-caret-move 1.6s step-end both, vsk-caret-blink 1.6s step-end both; }
    @keyframes vsk-caret-move {
      0% { transform: translateX(0); }
      21.9% { transform: translateX(${steps[0]}px); }
      37.5% { transform: translateX(${steps[1]}px); }
      51.3% { transform: translateX(${steps[2]}px); }
      100% { transform: translateX(${steps[2]}px); }
    }
    @keyframes vsk-caret-blink {
      0% { opacity: 1; } 11% { opacity: 0; } 21.9% { opacity: 1; }
      62% { opacity: 0; } 74% { opacity: 1; } 86% { opacity: 0; } 94% { opacity: 1; } 100% { opacity: 0; }
    }
    /* "skai" drawn on, then filled with sky */
    .vsk-stroke { fill: none; stroke: ${ink}; stroke-width: ${line}; stroke-linejoin: round;
      stroke-dasharray: 1 2; stroke-dashoffset: 0; stroke-opacity: 0;
      animation: vsk-draw .8s cubic-bezier(.45, 0, .25, 1) both, vsk-line-out .5s ease 3s both; }
    @keyframes vsk-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
    @keyframes vsk-line-out { from { stroke-opacity: 1; } to { stroke-opacity: 0; } }
    .vsk-sky { animation: vsk-fade-in .7s ease 2.7s both; }
    @keyframes vsk-fade-in { from { opacity: 0; } to { opacity: 1; } }
    .vsk-cloud { animation: vsk-drift linear infinite; }
    @keyframes vsk-drift { from { transform: translateX(0); } to { transform: translateX(var(--travel)); } }
    /* the words slide apart, and the brackets are drawn on, then filled */
    .vsk-via { animation: vsk-via-out .8s cubic-bezier(.22, 1, .36, 1) 3.3s both; }
    @keyframes vsk-via-out { from { transform: translateX(${slide}px); } to { transform: translateX(0); } }
    .vsk-skai { animation: vsk-skai-out .8s cubic-bezier(.22, 1, .36, 1) 3.3s both; }
    @keyframes vsk-skai-out { from { transform: translateX(-${slide}px); } to { transform: translateX(0); } }
    .vsk-bracket { fill: ${mint}; animation: vsk-fade-in .45s ease 4.05s both; }
    .vsk-bracket-line { fill: none; stroke: ${mint}; stroke-width: ${line}; stroke-linejoin: round;
      stroke-dasharray: 1 2; stroke-dashoffset: 0; stroke-opacity: 0;
      animation: vsk-draw .85s cubic-bezier(.45, 0, .25, 1) 3.35s both, vsk-line-out .3s ease 4.4s both; }
    @media (prefers-reduced-motion: reduce) {
      .vsk * { animation: none !important; }
    }
  </style>
  ${IN_VIEW}

  <path class="vsk-bracket" d="${bl.d}"/>
  <path class="vsk-bracket" d="${br.d}"/>
  <g mask="url(#vsk-bracket-out)">
    <path class="vsk-bracket-line" pathLength="1" d="${bl.d}"/>
    <path class="vsk-bracket-line" pathLength="1" style="animation-delay:3.45s, 4.4s" d="${br.d}"/>
  </g>

  <g class="vsk-via" fill="${ink}">
    <path class="vsk-key" style="animation-delay:.35s" d="${v.d}"/>
    <path class="vsk-key" style="animation-delay:.6s" d="${i.d}"/>
    <path class="vsk-key" style="animation-delay:.82s" d="${a.d}"/>
    <rect class="vsk-caret" x="${caretX}" y="${caretY}" width="${caretW}" height="${caretH}" fill="${mint}"/>
  </g>

  <g class="vsk-skai">
    <g class="vsk-sky" clip-path="url(#vsk-skai-clip)">
      <rect x="${sky.x}" y="${sky.y}" width="${sky.w}" height="${sky.h}" fill="url(#vsk-sky)"/>
${cloudTags}
    </g>
    <g mask="url(#vsk-skai-out)">
${skai.map((l, n) => `      <path class="vsk-stroke" pathLength="1" style="animation-delay:${DRAW_DELAYS[n]}s, 3s" d="${l.d}"/>`).join("\n")}
    </g>
  </g>
</svg>
`;
  // Several of these can sit inline on one page (the Studio's preview and
  // its kit buttons), and ids, classes and keyframes are shared by a whole
  // page: every name gets this logo's own mark, or one logo would take
  // another's clip, outline and slide.
  const t = markOf(`${logoSvg}|${tone ?? ""}`);
  return built
    .replace(VSK_NAME, `vsk${t}-`)
    .replace('class="vsk"', `class="vsk vsk${t}"`)
    .replace(".vsk *", `.vsk${t} *`)
    .replace(SPRITE_SLOT, (_, name) => sprites[name]);
};
