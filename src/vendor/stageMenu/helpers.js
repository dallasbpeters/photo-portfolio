// The Stage Menu, taken apart (README.md): defaults, colors, fonts, the spring and page finding.
// Plain JavaScript kept as it was written; lint skips src/vendor.
function _define_property(obj, key, value) {
  if (key in obj) {
    Object.defineProperty(obj, key, {
      value: value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  } else {
    obj[key] = value;
  }
  return obj;
}
const SANS =
  '"Inter", "Inter Placeholder", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; // sheet papers: ivory, camel, deep sage, midnight — then stone, linen, moss, slate
const PALETTE = [
  "#E7E1D6",
  "#C9B79C",
  "#6F7C72",
  "#2F3A4A",
  "#A08C78",
  "#D8D2C4",
  "#4F5D57",
  "#8A93A3",
];
const D = {
  links: [
    { label: "Work", link: "", newTab: false, tint: "#E7E1D6" },
    { label: "About", link: "", newTab: false, tint: "#C9B79C" },
    { label: "Journal", link: "", newTab: false, tint: "#6F7C72" },
    { label: "Contact", link: "", newTab: false, tint: "#2F3A4A" },
  ],
  footerLinks: [
    { label: "Instagram", link: "", newTab: false },
    { label: "LinkedIn", link: "", newTab: false },
    { label: "hello@studio.com", link: "", newTab: false },
  ],
  logo: { type: "Text", text: "Studio", height: 28, link: "", newTab: false },
  button: {
    label: "Menu",
    closeLabel: "Close",
    showLabel: true,
    fill: "#111214",
    color: "#F5F5F7",
    closeStyle: "Subtle",
  },
  header: {
    fill: "rgba(0, 0, 0, 0)",
    glass: "Auto",
    color: "#111214",
    padding: "20px 32px 20px 32px",
  },
  menu: {
    side: "Right",
    width: 40,
    title: "Menu",
    padding: "40px 56px 40px 56px",
    stage: "#101113",
    color: "#F5F5F7",
    muted: "#8E8F97",
    closeOnClick: true,
  },
  page: {
    scale: 0.86,
    tilt: 5,
    radius: "20px",
    shadow: "0px 40px 120px 0px rgba(0, 0, 0, 0.55)",
    dim: "rgba(0, 0, 0, 0.22)",
    border: "rgba(255, 255, 255, 0.10)",
  },
  spines: { show: true, step: 10, pull: 36, labels: true },
  motion: { duration: 0.7, bounce: 0.1, stagger: 0.05 },
  sections: { preview: true, active: true },
  phoneBreakpoint: 760,
  focusRing: "#6EA8FE",
}; // ---------------------------------------------------------------- helpers
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clamp01 = (v) => clamp(v, 0, 1);
const smooth = (x) => x * x * (3 - 2 * x);
/** spring progress over which the header's Menu and the stage's Close cross (held in one spot) */ const HANDOFF = 0.1;
const num = (v, fb) => {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : fb;
};
function pad4(v, fb) {
  if (typeof v === "number") return [v, v, v, v];
  if (typeof v !== "string") return fb;
  const p = v
    .trim()
    .split(/\s+/)
    .map((s) => parseFloat(s))
    .filter((n) => Number.isFinite(n));
  if (p.length === 1) return [p[0], p[0], p[0], p[0]];
  if (p.length === 2) return [p[0], p[1], p[0], p[1]];
  if (p.length === 3) return [p[0], p[1], p[2], p[1]];
  if (p.length >= 4) return [p[0], p[1], p[2], p[3]];
  return fb;
}
const hasLink = (l) => typeof l === "string" && l.trim().length > 0;
/** Accepts hex, rgb(a) and Framer color tokens (var(--token, fallback)). */ function rgba(
  c,
) {
  if (!c) return null;
  let s = c.trim();
  const v = s.match(/^var\([^,]+,\s*(.+)\)$/);
  if (v) s = v[1].trim();
  if (s.startsWith("#")) {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4)
      h = h
        .split("")
        .map((x) => x + x)
        .join("");
    const n = parseInt(h.slice(0, 6), 16);
    if (!Number.isFinite(n)) return null;
    const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
  }
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const p = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map((x) => parseFloat(x));
    return [p[0] || 0, p[1] || 0, p[2] || 0, Number.isFinite(p[3]) ? p[3] : 1];
  }
  return null;
}
function luminance(c) {
  const p = rgba(c);
  if (!p) return 1;
  const f = (u) => {
    u /= 255;
    return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]);
}
/** Event time in the performance.now() clock: real input time even when events arrive late in one batch. */ const evTime =
  (e) => {
    const now = performance.now();
    const t = e.timeStamp;
    return t > 0 && t <= now + 1 && now - t < 1e3 ? t : now;
  };
/** Blend two colors (a → b by t). Keeps a untouched (and Framer tokens live) when t is ~0. */ function mixColor(
  a,
  b,
  t,
) {
  if (t < 0.002) return a;
  const x = rgba(a);
  const y = rgba(b);
  if (!x || !y) return a;
  const m = (i) => Math.round(x[i] + (y[i] - x[i]) * t);
  return x[3] < 1
    ? `rgba(${m(0)}, ${m(1)}, ${m(2)}, ${x[3]})`
    : `rgb(${m(0)}, ${m(1)}, ${m(2)})`;
}
/** Same color with its alpha multiplied by k (capped at 1). */ function withAlpha(
  c,
  k,
) {
  const p = rgba(c);
  if (!p) return c;
  return `rgba(${p[0]}, ${p[1]}, ${p[2]}, ${Math.min(1, p[3] * k).toFixed(3)})`;
}
/** Header glass materials: fill, hairline, opaque fill for Reduce Transparency. */ const GLASS_LIGHT =
  {
    fill: "rgba(255, 255, 255, 0.72)",
    line: "rgba(0, 0, 0, 0.07)",
    solid: "#F7F7F8",
  };
const GLASS_DARK = {
  fill: "rgba(22, 23, 26, 0.62)",
  line: "rgba(255, 255, 255, 0.08)",
  solid: "#1A1B1E",
};
/** A color that stays readable on light or dark glass (keeps the author's color when it already contrasts). */ function inkOn(
  c,
  tone,
) {
  const l = luminance(c);
  if (tone === "dark" && l < 0.4) return "#F5F5F7";
  if (tone === "light" && l > 0.6) return "#111214";
  return c;
}
const tintOf = (l, i) =>
  (l && l.tint && l.tint.trim()) || PALETTE[i % PALETTE.length];
const isTransparent = (c) => {
  const p = rgba(c);
  return !p || p[3] === 0;
};
/** Turns Framer's font control value into CSS, with a safe fallback family. */ function fontCss(
  f,
  fallbackSize,
  fallbackWeight,
) {
  const o = {
    fontFamily: SANS,
    fontWeight: fallbackWeight,
    fontSize: fallbackSize,
  };
  if (f && typeof f === "object") {
    for (const k of Object.keys(f)) {
      const val = f[k];
      if (val === undefined || val === null || k === "variant") continue;
      o[k] = val;
    }
  }
  return o;
}
const fontPx = (f, fb) => num(f && f.fontSize, fb);
function samePage(href) {
  try {
    const u = new URL(href, window.location.href);
    const norm = (p) => p.replace(/\/+$/, "") || "/";
    return u.origin === window.location.origin &&
      norm(u.pathname) === norm(window.location.pathname)
      ? u
      : null;
  } catch {
    return null;
  }
}
/** Element for a #hash; with duplicate ids (layers hidden per breakpoint) the visible one wins. */ function resolveId(
  hash,
) {
  let id = hash.charAt(0) === "#" ? hash.slice(1) : hash;
  if (!id) return null;
  try {
    id = decodeURIComponent(id);
  } catch {
    // keep the raw id
  }
  try {
    const sel =
      typeof CSS !== "undefined" && CSS.escape
        ? `[id="${CSS.escape(id)}"]`
        : `[id="${id.replace(/"/g, '\\"')}"]`;
    const all = Array.from(document.querySelectorAll(sel));
    return all.find((el) => el.getClientRects().length > 0) || all[0] || null;
  } catch {
    const el = document.getElementById(id);
    return el instanceof HTMLElement ? el : null;
  }
}
/** The element a same-page #hash link points to, or null. */ function sectionOf(
  href,
) {
  if (!hasLink(href)) return null;
  const u = samePage(href);
  if (!u || u.hash.length < 2) return null;
  return resolveId(u.hash);
}
/** Light or dark by the first solid background from el upward; null when a picture or a mid tone decides it. */ function toneOf(
  el,
) {
  let a = el;
  while (a && a !== document.documentElement) {
    const cs = getComputedStyle(a);
    if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
    if (a.tagName === "IMG" || a.tagName === "VIDEO" || a.tagName === "CANVAS")
      return null;
    const c = rgba(cs.backgroundColor);
    if (c && c[3] > 0.5) {
      const l = luminance(cs.backgroundColor);
      return l < 0.2 ? "dark" : l > 0.3 ? "light" : null;
    }
    a = a.parentElement;
  }
  const body = rgba(getComputedStyle(document.body).backgroundColor);
  return body && body[3] > 0.5
    ? luminance(getComputedStyle(document.body).backgroundColor) < 0.2
      ? "dark"
      : "light"
    : null;
}
/** What sits behind the header row right now (three probes along its middle), ignoring the header itself. */ function toneBehind(
  root,
) {
  const r = root.getBoundingClientRect();
  const y = Math.max(1, Math.min(window.innerHeight - 1, r.top + r.height / 2));
  let dark = 0;
  let light = 0;
  for (const f of [0.25, 0.5, 0.75]) {
    const x = window.innerWidth * f;
    const stack = document.elementsFromPoint
      ? document.elementsFromPoint(x, y)
      : [];
    const hit =
      stack.find(
        (el) =>
          el !== root &&
          !el.contains(root) &&
          !root.contains(el) &&
          !el.closest(".stm-layer"),
      ) || null;
    const t = hit ? toneOf(hit) : null;
    if (t === "dark") dark++;
    else if (t === "light") light++;
  }
  return dark > light ? "dark" : light > dark ? "light" : null;
}
/** "fixed" / "sticky" when the header (or a wrapper) is pinned to the window, else null. */ function pinOf(
  root,
) {
  let a = root;
  while (a && a !== document.body) {
    const p = getComputedStyle(a).position;
    if (p === "fixed") return "fixed";
    if (p === "sticky") return "sticky";
    a = a.parentElement;
  }
  return null;
}
/** Index of the link whose section crosses the reading line (40 % down the window), or -1. */ function sectionInView(
  links,
) {
  const line = window.innerHeight * 0.4;
  let best = -1;
  let bestTop = -Infinity;
  links.forEach((l, i) => {
    const el = sectionOf(l.link);
    if (!el) return;
    const r = el.getBoundingClientRect(); // nested sections: the innermost (lowest top) one that holds the line wins
    if (r.height > 0 && r.top <= line && r.bottom > line && r.top > bestTop) {
      best = i;
      bestTop = r.top;
    }
  });
  return best;
} // ---------------------------------------------------------------- spring
/** Apple-style spring defined by perceptual duration and bounce. */ class Spring {
  tune(duration, bounce) {
    const d = Math.max(0.08, duration);
    const b = clamp(bounce, 0, 0.8);
    this.k = Math.pow((2 * Math.PI) / d, 2);
    this.c = (4 * Math.PI * (1 - b)) / d;
  }
  /** vmax: optional speed limit (units per second), applied in every substep so slow frames cannot exceed it */ step(
    dt,
    vmax = Infinity,
  ) {
    const n = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -this.k * (this.value - this.target) - this.c * this.velocity;
      this.velocity += a * h;
      if (this.velocity > vmax) this.velocity = vmax;
      else if (this.velocity < -vmax) this.velocity = -vmax;
      this.value += this.velocity * h;
    }
  }
  get resting() {
    return (
      Math.abs(this.value - this.target) < 4e-4 &&
      Math.abs(this.velocity) < 0.004
    );
  }
  snap() {
    this.value = this.target;
    this.velocity = 0;
  }
  constructor(v = 0) {
    _define_property(this, "value", void 0);
    _define_property(this, "target", void 0);
    _define_property(this, "velocity", 0);
    _define_property(this, "k", 80);
    _define_property(this, "c", 18);
    this.value = v;
    this.target = v;
  }
}
const TARGET_PROPS = [
  "transform",
  "transform-origin",
  "clip-path",
  "-webkit-clip-path",
  "will-change",
  "position",
  "z-index",
  "background-color",
  "backface-visibility",
];
/** A fixed element is only viewport-bound when no ancestor creates a containing block. */ function fixedToViewport(
  el,
  stop,
) {
  let a = el.parentElement;
  while (a && a !== stop) {
    const cs = getComputedStyle(a);
    if (
      cs.transform !== "none" ||
      cs.perspective !== "none" ||
      (cs.filter && cs.filter !== "none") ||
      /transform|perspective|filter/.test(cs.willChange || "") ||
      /paint|layout|strict|content/.test(cs.contain || "")
    )
      return false;
    a = a.parentElement;
  }
  return true;
}
function findPage() {
  const main = document.getElementById("main");
  if (main && main.parentElement === document.body) return main;
  const root = document.querySelector("[data-framer-root]");
  if (root instanceof HTMLElement && root !== document.body) return root;
  return main;
}
export { _define_property, SANS, PALETTE, D, clamp, clamp01, smooth, HANDOFF, num, pad4, hasLink, rgba, luminance, evTime, mixColor, withAlpha, GLASS_LIGHT, GLASS_DARK, inkOn, tintOf, isTransparent, fontCss, fontPx, samePage, resolveId, sectionOf, toneOf, toneBehind, pinOf, sectionInView, Spring, TARGET_PROPS, fixedToViewport, findPage };
