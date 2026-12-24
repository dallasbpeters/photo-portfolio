/** Anchor points and bezier handles of an SVG path, for drawing its construction. */
export interface Seg {
  c1?: [number, number];
  c2?: [number, number];
  from: [number, number];
  p: [number, number];
}
const TOKEN = /[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;
const ARGS: Record<string, number> = {
  a: 7,
  c: 6,
  h: 1,
  l: 2,
  m: 2,
  q: 4,
  s: 4,
  t: 2,
  v: 1,
  z: 0,
};

export const segments = (d: string): Seg[] => {
  const t = d.match(TOKEN) ?? [];
  const out: Seg[] = [];
  let x = 0,
    y = 0,
    sx = 0,
    sy = 0,
    cmd = "",
    i = 0;
  while (i < t.length) {
    if (/[a-z]/i.test(t[i])) {
      cmd = t[i];
      i++;
    }
    const lo = cmd.toLowerCase(),
      rel = cmd === lo,
      n = ARGS[lo];
    const v = t.slice(i, i + n).map(Number);
    i += n;
    const ox = rel ? x : 0,
      oy = rel ? y : 0;
    const from: [number, number] = [x, y];
    if (lo === "m") {
      x = ox + v[0];
      y = oy + v[1];
      sx = x;
      sy = y;
      cmd = rel ? "l" : "L";
      out.push({ from: [x, y], p: [x, y] });
    } else if (lo === "l") {
      x = ox + v[0];
      y = oy + v[1];
      out.push({ from, p: [x, y] });
    } else if (lo === "h") {
      x = (rel ? x : 0) + v[0];
      out.push({ from, p: [x, y] });
    } else if (lo === "v") {
      y = (rel ? y : 0) + v[0];
      out.push({ from, p: [x, y] });
    } else if (lo === "c") {
      const c1: [number, number] = [ox + v[0], oy + v[1]];
      const c2: [number, number] = [ox + v[2], oy + v[3]];
      x = ox + v[4];
      y = oy + v[5];
      out.push({ c1, c2, from, p: [x, y] });
    } else if (lo === "s") {
      const c2: [number, number] = [ox + v[0], oy + v[1]];
      x = ox + v[2];
      y = oy + v[3];
      out.push({ c2, from, p: [x, y] });
    } else if (lo === "q") {
      const c: [number, number] = [ox + v[0], oy + v[1]];
      x = ox + v[2];
      y = oy + v[3];
      out.push({ c1: c, c2: c, from, p: [x, y] });
    } else if (lo === "t" || lo === "a") {
      x = ox + v[n - 2];
      y = oy + v[n - 1];
      out.push({ from, p: [x, y] });
    } else if (lo === "z") {
      x = sx;
      y = sy;
      if (i < t.length && !/[a-z]/i.test(t[i])) {
        break;
      }
    }
  }
  // drop zero-length segments (the kit's paths use "v0" as a smooth-point marker)
  return out.filter(
    (s, k) =>
      k === 0 || Math.hypot(s.p[0] - s.from[0], s.p[1] - s.from[1]) > 0.01
  );
};
