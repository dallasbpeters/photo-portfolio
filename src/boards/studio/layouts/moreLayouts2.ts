import { circle, photo, rect, said, setText } from "./layoutKit";
import { footer } from "./layoutParts";
import { type LayoutKit, pill } from "./layoutTool";
import { photoShade } from "./photoShade";
import { raw } from "./tape";

/**
 * The second half of the extra layouts (moreLayouts.ts lists them all):
 * this-or-that, a question, coming soon, a job post, a magazine cover, a
 * ticket. Split only to keep each file readable.
 */

const CHOICE_SPLIT = /\s*(?:\/|\n|\bvs\.?\b|\bor\b)\s*/i;

const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

export const thisThat = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const [a = "", b = ""] = said(k.v, "headline")
    .split(CHOICE_SPLIT)
    .filter(Boolean);
  const half = (x: number, word: string, fill: string, ink: string) => {
    const set = setText(k.head, word, {
      align: "center",
      fill: ink,
      keep: true,
      lead: 1,
      maxH: H * 0.4,
      size: u * 12,
      w: W / 2 - m * 2,
      x: x + m,
      y: H / 2 - u * 6,
    });
    return { h: set.h, svg: rect(x, 0, W / 2, H, fill) + set.svg };
  };
  const left = half(0, a, c.ground, k.c.head ?? c.ink);
  const ask = setText(k.small, said(k.v, "kicker"), {
    align: "center",
    fill: k.c.kicker ?? c.muted,
    maxLines: 1,
    size: u * 3.2,
    track: 0.12,
    upper: true,
    w: W - m * 2,
    x: m,
    y: m,
  });
  const vs =
    circle(W / 2, H / 2, u * 7, c.ground) +
    setText(k.display, "or", {
      align: "center",
      fill: c.ink,
      maxLines: 1,
      size: u * 5,
      w: u * 14,
      x: W / 2 - u * 7,
      y: H / 2 - u * 3.4,
    }).svg;
  // The body along the foot of the first half, clear of the handle.
  const body = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxH: H - m - u * 6 - Math.max(H * 0.72, H / 2 - u * 6 + left.h + u * 4),
    maxLines: 3,
    size: u * 3,
    w: W / 2 - m * 2,
    x: m,
    // Under the first word, however tall it came out.
    y: Math.max(H * 0.72, H / 2 - u * 6 + left.h + u * 4),
  });
  return (
    left.svg +
    half(W / 2, b, c.accent, k.c.head ?? c.ground).svg +
    ask.svg +
    body.svg +
    vs
  );
};

export const qa = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const letter = (ch: string, y: number) =>
    setText(k.display, ch, {
      fill: c.accent,
      maxLines: 1,
      size: u * 14,
      w: u * 14,
      x: m,
      y,
    });
  const x = m + u * 16;
  const q = setText(k.head, said(k.v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1.08,
    maxH: H * 0.48,
    size: u * 7.6,
    w: W - x - m,
    x,
    y: m + u * 2,
  });
  const ay = m + Math.max(u * 18, q.h + u * 8);
  const a = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? c.muted,
    lead: 1.4,
    maxH: H - ay - m - u * 8,
    size: u * 4,
    w: W - x - m,
    x,
    y: ay + u * 2,
  });
  return letter("Q", m) + q.svg + letter("A", ay) + a.svg + footer(k);
};

export const soon = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const top = setText(k.small, said(k.v, "kicker"), {
    align: "center",
    fill: k.c.kicker ?? c.accent,
    maxLines: 1,
    size: u * 3.6,
    track: 0.3,
    upper: true,
    w: W - m * 2,
    x: m,
    y: H * 0.3,
  });
  const head = setText(k.head, said(k.v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 0.95,
    maxH: H * 0.3,
    size: u * 18,
    w: W - m * 2,
    x: m,
    y: H * 0.3 + u * 8,
  });
  const body = setText(k.body, said(k.v, "body"), {
    align: "center",
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxLines: 2,
    size: u * 3.4,
    w: W - m * 4,
    x: m * 2,
    y: H * 0.3 + u * 12 + head.h,
  });
  return top.svg + head.svg + body.svg + footer(k, c.muted, "right");
};

export const hiring = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const tag = pill(
    k,
    said(k.v, "kicker"),
    m,
    m,
    c.accent,
    k.c.kicker ?? c.ground
  );
  const head = setText(k.head, said(k.v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1.02,
    maxH: H * 0.42,
    size: u * 11,
    w: W - m * 2,
    x: m,
    y: m + u * 14,
  });
  const y0 = m + u * 20 + head.h;
  // As many as fit above the button: a long title pushes the list down.
  const fits = Math.floor((H - m - u * 11 - y0) / (u * 7));
  const items = lines(said(k.v, "body")).slice(
    0,
    Math.max(0, Math.min(4, fits))
  );
  const rows = items
    .map(
      (item, i) =>
        rect(m, y0 + i * u * 7 + u * 1.6, u * 1.6, u * 1.6, c.accent) +
        setText(k.body, item, {
          fill: k.c.text ?? c.ink,
          maxLines: 1,
          size: u * 3.8,
          w: W - m * 2 - u * 5,
          x: m + u * 5,
          y: y0 + i * u * 7,
        }).svg
    )
    .join("");
  const cta = pill(k, said(k.v, "cta"), m, H - m - u * 8.2, c.ink, c.ground);
  return tag.svg + head.svg + rows + cta.svg;
};

export const magazine = (k: LayoutKit) => {
  const { m, u, W, H } = k;
  const pic = photo(k.image, { h: H, w: W, x: 0, y: 0 }, k.c.accent);
  const shade = photoShade(k, 0.5);
  // The masthead spans the cover whatever the name's length: sized to it.
  const title = said(k.v, "kicker").toUpperCase();
  const across = k.head ? k.head.getAdvanceWidth(title, 100) / 100 : 1;
  const mast = setText(k.display, title, {
    align: "center",
    fill: k.c.kicker ?? "#ffffff",
    lead: 0.9,
    maxLines: 1,
    size: Math.min(u * 22, ((W - m * 2) / Math.max(across, 0.01)) * 0.98),
    w: W - m * 2,
    x: m,
    y: m * 0.7,
  });
  // Clear of the masthead, however tall it came out.
  const lineY = Math.max(H - m - u * 26, m * 0.7 + mast.h + u * 4);
  const head = setText(k.head, said(k.v, "headline"), {
    fill: k.c.head ?? "#ffffff",
    keep: true,
    lead: 1,
    // Clear of the foot, with room for the line under it.
    maxH: Math.min(H * 0.34, H - m - lineY - u * 8),
    size: u * 8,
    w: W * 0.7,
    x: m,
    y: lineY,
  });
  const sub = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? "#ffffffcc",
    maxLines: 2,
    size: u * 3.2,
    w: W * 0.7,
    x: m,
    y: lineY + head.h + u * 3,
  });
  return pic + shade + mast.svg + head.svg + sub.svg;
};

export const ticket = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const x = m;
  const y = H * 0.24;
  const w = W - m * 2;
  const h = H * 0.52;
  const stub = w * 0.3;
  const notch = u * 4;
  const body =
    rect(x, y, w, h, c.accent, u * 2.4) +
    circle(x + stub, y, notch, c.ground) +
    circle(x + stub, y + h, notch, c.ground) +
    raw(
      `<path d="M${x + stub} ${y + notch * 1.4}V${y + h - notch * 1.4}" stroke="${c.ground}" stroke-width="${u * 0.5}" stroke-dasharray="${u * 1.6} ${u * 1.4}"/>`
    );
  const date = setText(k.display, said(k.v, "kicker"), {
    align: "center",
    fill: k.c.kicker ?? c.ground,
    lead: 1,
    maxH: h - u * 10,
    size: u * 8,
    upper: true,
    w: stub - u * 6,
    x: x + u * 3,
    y: y + u * 6,
  });
  const head = setText(k.head, said(k.v, "headline"), {
    fill: k.c.head ?? c.ground,
    keep: true,
    lead: 1.02,
    maxH: h * 0.55,
    size: u * 8,
    w: w - stub - u * 10,
    x: x + stub + u * 5,
    y: y + u * 5,
  });
  const where = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? c.ground,
    maxLines: 2,
    size: u * 3.2,
    w: w - stub - u * 10,
    x: x + stub + u * 5,
    y: y + u * 7 + head.h,
  });
  const admit = setText(k.plain, said(k.v, "cta"), {
    fill: c.ground,
    maxLines: 1,
    size: u * 2.8,
    track: 0.2,
    upper: true,
    w: w - stub - u * 10,
    x: x + stub + u * 5,
    y: y + h - u * 7,
  });
  return body + date.svg + head.svg + where.svg + admit.svg + footer(k);
};
