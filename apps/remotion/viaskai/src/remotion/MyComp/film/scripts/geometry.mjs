/**
 * The bounding box of an SVG path, from its `d` alone: no browser, no
 * dependencies. Curves are sampled, which is exact enough to place a caret
 * and a sky; arcs count their end points only.
 */

const TOKEN = /[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;
const ARGS = { a: 7, c: 6, h: 1, l: 2, m: 2, q: 4, s: 4, t: 2, v: 1, z: 0 };
const STEPS = 16;

const cubic = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return (
    u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
  );
};

const quad = (p0, p1, p2, t) => {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
};

const COMMAND = /[a-z]/i;

const extend = (box, px, py) => {
  box.minX = Math.min(box.minX, px);
  box.maxX = Math.max(box.maxX, px);
  box.minY = Math.min(box.minY, py);
  box.maxY = Math.max(box.maxY, py);
};

/** The first control point of a cubic: given (c), or reflected (s). */
const firstControl = (state, lower, v, ox, oy) => {
  if (lower === "c") {
    return [ox + v[0], oy + v[1]];
  }
  if (state.lastCtrl) {
    return [2 * state.x - state.lastCtrl[0], 2 * state.y - state.lastCtrl[1]];
  }
  return [state.x, state.y];
};

const lineTo = (state, box, v, ox, oy) => {
  state.x = ox + v[0];
  state.y = oy + v[1];
  extend(box, state.x, state.y);
  return null;
};

const curveTo = (lower) => (state, box, v, ox, oy) => {
  const [x1, y1] = firstControl(state, lower, v, ox, oy);
  const k = lower === "c" ? 2 : 0;
  const x2 = ox + v[k];
  const y2 = oy + v[k + 1];
  const ex = ox + v[k + 2];
  const ey = oy + v[k + 3];
  for (let s = 1; s <= STEPS; s += 1) {
    const t = s / STEPS;
    extend(box, cubic(state.x, x1, x2, ex, t), cubic(state.y, y1, y2, ey, t));
  }
  state.x = ex;
  state.y = ey;
  return [x2, y2];
};

/** Each command moves the pen; c and s return their last control point. */
const HANDLERS = {
  a: (state, box, v, ox, oy) => {
    state.x = ox + v[5];
    state.y = oy + v[6];
    extend(box, state.x, state.y);
    return null;
  },
  c: curveTo("c"),
  h: (state, box, v, ox) => {
    state.x = ox + v[0];
    extend(box, state.x, state.y);
    return null;
  },
  l: lineTo,
  m: (state, box, v, ox, oy) => {
    lineTo(state, box, v, ox, oy);
    state.startX = state.x;
    state.startY = state.y;
    return null;
  },
  q: (state, box, v, ox, oy) => {
    const qx = ox + v[0];
    const qy = oy + v[1];
    const ex = ox + v[2];
    const ey = oy + v[3];
    for (let s = 1; s <= STEPS; s += 1) {
      const t = s / STEPS;
      extend(box, quad(state.x, qx, ex, t), quad(state.y, qy, ey, t));
    }
    state.x = ex;
    state.y = ey;
    return null;
  },
  s: curveTo("s"),
  t: lineTo,
  v: (state, box, v, _ox, oy) => {
    state.y = oy + v[0];
    extend(box, state.x, state.y);
    return null;
  },
  z: (state) => {
    state.x = state.startX;
    state.y = state.startY;
    return null;
  },
};

/** { minX, minY, maxX, maxY } of one path's `d`. */
export const pathBox = (d) => {
  const tokens = d.match(TOKEN) ?? [];
  const box = {
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
  };
  const state = { lastCtrl: null, startX: 0, startY: 0, x: 0, y: 0 };
  let command = "";
  let i = 0;
  while (i < tokens.length) {
    if (COMMAND.test(tokens[i])) {
      command = tokens[i];
      i += 1;
    }
    const lower = command.toLowerCase();
    const rel = command === lower;
    const n = ARGS[lower];
    const v = tokens.slice(i, i + n).map(Number);
    i += n;
    const ox = rel ? state.x : 0;
    const oy = rel ? state.y : 0;
    state.lastCtrl = HANDLERS[lower]?.(state, box, v, ox, oy) ?? null;
    if (lower === "m") {
      command = rel ? "l" : "L";
    }
    if (n === 0 && i < tokens.length && !COMMAND.test(tokens[i])) {
      break;
    }
  }
  return box;
};
