import { circle, rect, said, setText } from "./layoutKit";
import { footer, placed, placedAt } from "./layoutParts";
import { type LayoutKit, pill } from "./layoutTool";
import { photoArea } from "./photoArea";
import { photoShade } from "./photoShade";
import { raw } from "./tape";

/**
 * The second half of the extra layouts (moreLayouts.ts lists them all):
 * this-or-that, a question, coming soon, a job post, a magazine cover, a
 * ticket. Split only to keep each file readable.
 */

const CHOICE_SPLIT = /\s*(?:\/|\n|\bvs\.?\b|\bor\b)\s*/i;

/** The most lines a job post lists. */
const MAX_ROLES = 4;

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
  // The two words in the middle, or at the top or foot (Text position).
  const where = String(k.v.textPos || "middle");
  let wordY = H / 2 - u * 6;
  if (where === "top") {
    wordY = m + u * 10;
  } else if (where === "bottom") {
    wordY = H * 0.62;
  }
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
      y: wordY,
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
  // The body under the first word, however tall it came out.
  const bodyY = wordY + left.h + u * 4;
  const body = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxH: H - m - bodyY,
    maxLines: 3,
    size: u * 3,
    w: W / 2 - m * 2,
    x: m,
    y: bodyY,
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
  const foot = H - m - u * 6;
  const block = placed(k, m, foot - m, (y0) => {
    const q = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.08,
      maxH: H * 0.48,
      size: u * 7.6,
      w: W - x - m,
      x,
      y: y0 + u * 2,
    });
    // The answer under the question: never above the Q's foot.
    const ay = y0 + Math.max(u * 16, q.h) + u * 4;
    const a = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? c.muted,
      lead: 1.4,
      maxH: foot - ay - u * 2,
      size: u * 4,
      w: W - x - m,
      x,
      y: ay + u * 2,
    });
    return {
      h: Math.max(ay + u * 14, ay + u * 2 + a.h) - y0,
      svg: letter("Q", y0) + q.svg + letter("A", ay) + a.svg,
    };
  });
  return block.svg + footer(k);
};

export const soon = (k: LayoutKit) => {
  const { m, u, H } = k;
  const block = placedAt(k, "middle", m, H - m * 2 - u * 6, (y0) =>
    soonAt(k, y0)
  );
  return block.svg + footer(k, k.c.muted, "right");
};

const soonAt = (k: LayoutKit, y0: number) => {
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
    y: y0,
  });
  const headY = y0 + (top.h ? top.h + u * 4 : 0);
  const head = setText(k.head, said(k.v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 0.95,
    maxH: H * 0.3,
    size: u * 18,
    w: W - m * 2,
    x: m,
    y: headY,
  });
  const bodyY = headY + head.h + u * 4;
  const body = setText(k.body, said(k.v, "body"), {
    align: "center",
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxLines: 3,
    size: u * 3.4,
    w: W - m * 4,
    x: m * 2,
    y: bodyY,
  });
  return {
    h: (body.h ? bodyY + body.h : headY + head.h) - y0,
    svg: top.svg + head.svg + body.svg,
  };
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
  const top = m + u * 14;
  const foot = H - m - u * 11;
  const words = placed(k, top, foot - top, (y) => {
    const head = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.02,
      maxH: H * 0.42,
      size: u * 11,
      w: W - m * 2,
      x: m,
      y,
    });
    // Each line its own height, as many as fit above the button.
    let rowY = y + head.h + u * 6;
    const rows: string[] = [];
    for (const item of lines(said(k.v, "body")).slice(0, MAX_ROLES)) {
      const t = setText(k.body, item, {
        fill: k.c.text ?? c.ink,
        maxH: foot - rowY,
        maxLines: 2,
        size: u * 3.8,
        w: W - m * 2 - u * 5,
        x: m + u * 5,
        y: rowY,
      });
      if (!t.h) {
        break;
      }
      rows.push(rect(m, rowY + u * 1.6, u * 1.6, u * 1.6, c.accent) + t.svg);
      rowY += t.h + u * 3;
    }
    return { h: rowY - y, svg: head.svg + rows.join("") };
  });
  const cta = pill(k, said(k.v, "cta"), m, H - m - u * 8.2, c.accent, c.ground);
  return tag.svg + words.svg + cta.svg + footer(k, c.muted, "right");
};

export const magazine = (k: LayoutKit) => {
  const { m, u, W, H } = k;
  const pic = photoArea(k, { h: H, w: W, x: 0, y: 0 }, k.c.accent);
  const shade = photoShade(k, 0.5);
  // The masthead spans the cover whatever the name's length: sized to it.
  const title = said(k.v, "kicker").toUpperCase();
  const across = k.head ? k.head.getAdvanceWidth(title, 100) / 100 : 1;
  const mast = setText(k.kick, title, {
    align: "center",
    fill: k.c.kicker ?? "#ffffff",
    lead: 0.9,
    maxLines: 1,
    size: Math.min(u * 22, ((W - m * 2) / Math.max(across, 0.01)) * 0.98),
    w: W - m * 2,
    x: m,
    y: m * 0.7,
  });
  // The cover lines at the foot, clear of the masthead, or where Text
  // position puts them.
  const top = m * 0.7 + mast.h + u * 4;
  const coverLines = placedAt(k, "bottom", top, H - m - top, (lineY) => {
    const head = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? "#ffffff",
      keep: true,
      lead: 1,
      maxH: Math.min(H * 0.34, H - m - top - u * 8),
      size: u * 8,
      w: W * 0.7,
      x: m,
      y: lineY,
    });
    const subY = lineY + head.h + u * 3;
    const sub = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? "#ffffffcc",
      maxLines: 3,
      size: u * 3.2,
      w: W * 0.7,
      x: m,
      y: subY,
    });
    return {
      h: (sub.h ? subY + sub.h : lineY + head.h) - lineY,
      svg: head.svg + sub.svg,
    };
  });
  return pic + shade + mast.svg + coverLines.svg;
};

export const ticket = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const x = m;
  const h = H * 0.52;
  // In the middle, or at the top or foot when Text position says so.
  const spot = String(k.v.textPos || "middle");
  let y = H * 0.24;
  if (spot === "top") {
    y = m;
  } else if (spot === "bottom") {
    y = H - m - u * 6 - h;
  }
  const w = W - m * 2;
  const stub = w * 0.3;
  const notch = u * 4;
  const body =
    rect(x, y, w, h, c.accent, u * 2.4) +
    circle(x + stub, y, notch, c.ground) +
    circle(x + stub, y + h, notch, c.ground) +
    raw(
      `<path d="M${x + stub} ${y + notch * 1.4}V${y + h - notch * 1.4}" stroke="${c.ground}" stroke-width="${u * 0.5}" stroke-dasharray="${u * 1.6} ${u * 1.4}"/>`
    );
  const date = setText(k.kick, said(k.v, "kicker"), {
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
