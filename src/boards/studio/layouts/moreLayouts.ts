import { circle, photo, rect, said, setText } from "./layoutKit";
import { footer, kicker, placed } from "./layoutParts";
import { type Layout, type LayoutKit, pill } from "./layoutTool";
import { hiring, magazine, qa, soon, thisThat, ticket } from "./moreLayouts2";
import { photoArea, photoGap } from "./photoArea";

/**
 * More post layouts: big type, a number, a list, an offer, a logo card, a
 * framed or round photo, a color band, this-or-that, a question, coming
 * soon, a job post, a magazine cover and a ticket. Same words and settings
 * as the first set (socialLayouts.ts), so switching keeps what was typed.
 */

/** Splits "this / that", "this vs that" or "this or that" into two words. */

/** The polaroid's photo, as a share of the room it has, at 100%. */
const POLAROID_SHARE = 0.85;

const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

const poster = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const words = placed(k, m, H - m * 2 - u * 9, (y0) => {
    const top = kicker(k, m, y0, W - m * 2);
    const headY = y0 + top.h + u * 5;
    const head = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 0.9,
      maxH: H - m * 2 - top.h - u * 26,
      size: u * 26,
      w: W - m * 2,
      x: m,
      y: headY,
    });
    const bodyY = headY + head.h + u * 4;
    const body = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: H - m - u * 9 - bodyY,
      maxLines: 3,
      size: u * 3.6,
      w: W - m * 2,
      x: m,
      y: bodyY,
    });
    return {
      h: (body.h ? bodyY + body.h : headY + head.h) - y0,
      svg: top.svg + head.svg + body.svg,
    };
  });
  return words.svg + footer(k);
};

const stat = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const words = placed(k, m, H - m * 2 - u * 8, (y0) => {
    const num = setText(k.display, said(k.v, "kicker"), {
      fill: k.c.kicker ?? c.accent,
      lead: 0.9,
      maxLines: 1,
      size: u * 34,
      w: W - m * 2,
      x: m,
      y: y0 + u * 4,
    });
    const label = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.05,
      maxH: H * 0.45,
      size: u * 7,
      w: W - m * 2,
      x: m,
      y: y0 + u * 6 + num.h + u * 4,
    });
    const bodyY = y0 + u * 14 + num.h + label.h;
    const body = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: H - m - u * 8 - (m + u * 14 + num.h + label.h),
      size: u * 3.4,
      w: W - m * 2,
      x: m,
      y: bodyY,
    });
    return {
      h: (body.h ? bodyY + body.h : y0 + u * 10 + num.h + label.h) - y0,
      svg: num.svg + label.svg + body.svg,
    };
  });
  return words.svg + footer(k);
};

const list = (k: LayoutKit) =>
  placed(k, k.m, k.H - k.m * 2 - k.u * 7, (y0) => listAt(k, y0)).svg +
  footer(k);

const listAt = (k: LayoutKit, y0: number) => {
  const { c, m, u, W, H } = k;
  const top = kicker(k, m, y0, W - m * 2);
  const headY = y0 + (top.h ? top.h + u * 3 : 0);
  const head = setText(k.head, said(k.v, "headline"), {
    fill: k.c.head ?? c.ink,
    keep: true,
    lead: 1.05,
    maxH: H * 0.42,
    size: u * 9,
    w: W - m * 2,
    x: m,
    y: headY,
  });
  const items = lines(said(k.v, "body")).slice(0, 5);
  const startY = headY + head.h + u * 6;
  // Rows measured from the top of the area, so moving the block keeps them.
  const room = H - m - u * 7 - (startY - y0 + m);
  const row = Math.min(u * 11, room / Math.max(1, items.length));
  const rows = items.map((item, i) => {
    const y = startY + i * row;
    const n = setText(k.display, String(i + 1).padStart(2, "0"), {
      fill: c.accent,
      maxLines: 1,
      size: Math.min(u * 5, row * 0.6),
      w: u * 12,
      x: m,
      y,
    });
    const t = setText(k.body, item, {
      fill: k.c.text ?? c.ink,
      maxLines: 2,
      size: Math.min(u * 4.2, row * 0.45),
      w: W - m * 2 - u * 14,
      x: m + u * 14,
      y: y + u * 0.6,
    });
    const line = rect(
      m,
      y + row - u * 2,
      W - m * 2,
      Math.max(1, u * 0.15),
      c.muted
    );
    return n.svg + t.svg + (i < items.length - 1 ? line : "");
  });
  return {
    h: startY + row * items.length - y0,
    svg: top.svg + head.svg + rows.join(""),
  };
};

const offer = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const r = Math.min(W, H) * 0.15;
  const cx = W - m - r;
  const cy = m + r;
  const badge =
    circle(cx, cy, r, c.accent) +
    setText(k.kick, said(k.v, "kicker"), {
      align: "center",
      fill: k.c.kicker ?? c.ground,
      lead: 0.95,
      maxH: r * 1.2,
      size: r * 0.42,
      w: r * 1.6,
      x: cx - r * 0.8,
      y: cy - r * 0.42,
    }).svg;
  const start = m + r * 2 + u * 4;
  const words = placed(k, start, H - m - u * 11 - start, (y0) => {
    const head = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.02,
      maxH: H - m * 2 - r * 2 - u * 22,
      size: u * 11,
      w: W - m * 2,
      x: m,
      y: y0,
    });
    const bodyY = y0 + u * 4 + head.h;
    const body = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxLines: 3,
      size: u * 3.6,
      w: W - m * 2,
      x: m,
      y: bodyY,
    });
    return {
      h: (body.h ? bodyY + body.h : y0 + head.h) - y0,
      svg: head.svg + body.svg,
    };
  });
  const cta = pill(k, said(k.v, "cta"), m, H - m - u * 8.2, c.accent, c.ground);
  return badge + words.svg + cta.svg;
};

const logoCard = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const box = Math.min(W, H) * 0.34 * k.picShare;
  const logo = photo(
    k.image,
    { h: box, w: box * 1.6, x: (W - box * 1.6) / 2, y: H * 0.42 - box },
    c.accent,
    "rect",
    u * 2,
    "contain"
  );
  const top = H * 0.42 + u * 6;
  const foot = H - m - u * 6;
  const words = placed(k, top, foot - top, (y0) => {
    const line = setText(k.head, said(k.v, "headline"), {
      align: "center",
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.1,
      maxH: H * 0.4,
      size: u * 6,
      w: W - m * 4,
      x: m * 2,
      y: y0,
    });
    const bodyY = y0 + line.h + u * 3;
    const body = setText(k.body, said(k.v, "body"), {
      align: "center",
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: foot - bodyY,
      maxLines: 3,
      size: u * 3.4,
      w: W - m * 4,
      x: m * 2,
      y: bodyY,
    });
    return {
      h: (body.h ? bodyY + body.h : y0 + line.h) - y0,
      svg: line.svg + body.svg,
    };
  });
  return logo + words.svg + footer(k, c.muted, "right");
};

const polaroid = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  // Room is kept under the card for the body, when there is one.
  const below = said(k.v, "body") ? u * 12 : 0;
  const room = Math.min(W - m * 2, H - m * 2 - u * 26 - below);
  // 100% leaves a little room, so the photo size can grow it too.
  const side = room * Math.min(1, POLAROID_SHARE * k.picShare);
  const x = (W - side) / 2;
  const pad = u * 3;
  const block = placed(k, m + u * 3, H - m * 2 - u * 9, (y) => {
    const caption = setText(k.head, said(k.v, "headline"), {
      align: "center",
      fill: k.c.head ?? "#1a1a1a",
      keep: true,
      maxLines: 2,
      size: u * 4.6,
      w: side,
      x,
      y: y + side + u * 4,
    });
    // The card grows to hold the caption, however big it is set.
    const cardH = side + pad * 2 + Math.max(u * 18, caption.h + u * 8);
    const card =
      rect(x - pad, y - pad, side + pad * 2, cardH, "#ffffff") +
      photoArea(k, { h: side, w: side, x, y }, c.muted);
    // The body under the card, off the tilt so it reads straight.
    const noteY = y - pad + cardH + u * 4;
    const note = setText(k.body, said(k.v, "body"), {
      align: "center",
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: H - m - u * 4 - noteY,
      maxLines: 2,
      size: u * 3.2,
      w: W - m * 2,
      x: m,
      y: noteY,
    });
    return {
      h: (note.h ? noteY + note.h : y - pad + cardH) - y,
      svg: `<g transform="rotate(-2.5 ${W / 2} ${y + cardH / 2})">${card}${caption.svg}</g>${note.svg}`,
    };
  });
  return block.svg + footer(k, c.muted, "right");
};

const roundPhoto = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  // Room is kept under it (or beside it on a banner) for the words.
  const d = Math.min(
    k.wide ? H - m * 2 : Math.min(W, H) * 0.72,
    (k.wide ? H - m * 2 : Math.min(W, H) * 0.52) * k.picShare
  );
  // More than one photo: a row of circles, as tall as the one would be.
  const many = k.photos.length > 1;
  const across = many
    ? Math.min(
        k.wide ? W * 0.55 : W - m * 2,
        k.photos.length * d + (k.photos.length - 1) * photoGap(k)
      )
    : d;
  const pic = photoArea(
    k,
    { h: d, w: across, x: k.wide ? m : (W - across) / 2, y: m },
    c.muted,
    "circle"
  );
  const x = k.wide ? m * 2 + across : m;
  const y = k.wide ? m : m + d + u * 6;
  const foot = H - m - u * 6;
  const words = placed(k, y, foot - y, (y0) => {
    const head = setText(k.head, said(k.v, "headline"), {
      align: k.wide ? "left" : "center",
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.05,
      maxH: H - y - m - u * 12,
      size: u * 8,
      w: W - x - m,
      x,
      y: y0,
    });
    const bodyY = y0 + head.h + u * 3;
    const body = setText(k.body, said(k.v, "body"), {
      align: k.wide ? "left" : "center",
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: foot - bodyY,
      maxLines: 3,
      size: u * 3.4,
      w: W - x - m,
      x,
      y: bodyY,
    });
    return {
      h: (body.h ? bodyY + body.h : y0 + head.h) - y0,
      svg: head.svg + body.svg,
    };
  });
  return pic + words.svg + footer(k, c.muted, k.wide ? "right" : "left");
};

const band = (k: LayoutKit) => {
  const { c, m, u, W, H } = k;
  const bandH = H * 0.38;
  // In the middle, or at the top or foot when Text position says so.
  const where = String(k.v.textPos || "middle");
  let bandY = (H - bandH) / 2;
  if (where === "top") {
    bandY = m + u * 10;
  } else if (where === "bottom") {
    bandY = Math.max(m + u * 10, H - m - u * 24 - bandH);
  }
  const top = kicker(k, m, bandY - u * 9, W - m * 2, c.ink);
  const head = setText(k.head, said(k.v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ground,
    keep: true,
    lead: 1,
    maxH: bandH - u * 8,
    size: u * 12,
    w: W - m * 2,
    x: m,
    y: bandY + u * 4,
  });
  const fitted = setText(k.head, said(k.v, "headline"), {
    align: "center",
    fill: k.c.head ?? c.ground,
    keep: true,
    lead: 1,
    maxH: bandH - u * 8,
    size: head.size || u * 12,
    w: W - m * 2,
    x: m,
    y: bandY + (bandH - head.h) / 2,
  });
  const body = setText(k.body, said(k.v, "body"), {
    align: "center",
    fill: k.c.text ?? c.muted,
    lead: 1.35,
    maxH: H - m - u * 6 - (bandY + bandH + u * 5),
    maxLines: 3,
    size: u * 3.4,
    w: W - m * 2,
    x: m,
    y: bandY + bandH + u * 5,
  });
  const ctaY = bandY + bandH + u * 5 + (body.h ? body.h + u * 4 : 0);
  const cta = said(k.v, "cta")
    ? pill(k, said(k.v, "cta"), m, ctaY, c.accent, c.ground)
    : { svg: "" };
  return (
    rect(0, bandY, W, bandH, c.accent) +
    top.svg +
    fitted.svg +
    body.svg +
    cta.svg +
    footer(k)
  );
};

export const MORE_LAYOUTS: Layout[] = [
  {
    brand: (b) => ({ headline: b.headline ?? b.name }),
    draw: poster,
    id: "poster",
    label: "Big type poster",
    words: { headline: "Make it bold", kicker: "New season" },
  },
  {
    brand: (b) => ({ body: b.sentences[0], headline: null, kicker: null }),
    draw: stat,
    id: "stat",
    label: "Big number",
    words: {
      body: "From a survey of 400 customers this spring.",
      headline: "of customers come back within a year",
      kicker: "87%",
    },
  },
  {
    brand: () => ({ body: null, headline: null, kicker: null }),
    draw: list,
    id: "list",
    label: "Numbered list",
    words: {
      body: "Start with the problem\nShow, don't tell\nEnd with one clear ask",
      headline: "Three rules for a better launch",
      kicker: "Quick tips",
    },
  },
  {
    brand: (b) => ({ cta: b.cta, kicker: null }),
    draw: offer,
    id: "offer",
    label: "Offer badge",
    words: {
      body: "This week only, on everything in the shop.",
      cta: "Shop now",
      headline: "Our biggest sale of the year",
      kicker: "20% off",
    },
  },
  {
    brand: (b) => ({ headline: b.tagline ?? b.name }),
    draw: logoCard,
    id: "logo-card",
    label: "Logo and tagline",
    picture: "logo",
    words: {
      body: "Small-batch prints, made by hand in our own studio.",
      headline: "Made with care, built to last",
    },
  },
  {
    brand: (b) => ({ headline: b.tagline }),
    draw: polaroid,
    id: "polaroid",
    label: "Framed photo",
    picture: "photo",
    words: {
      body: "A first look at how the new series came together.",
      headline: "Behind the scenes",
    },
  },
  {
    brand: (b) => ({ body: b.sentences[0], headline: b.headline }),
    draw: roundPhoto,
    id: "round-photo",
    label: "Round photo",
    picture: "photo",
    words: {
      body: "Meet the people who make it happen.",
      headline: "Meet the team",
    },
  },
  {
    brand: (b) => ({ cta: b.cta, headline: b.headline }),
    draw: band,
    id: "band",
    label: "Color band",
    words: {
      body: "A new way to order prints, ready this week.",
      cta: "Learn more",
      headline: "Something new is here",
      kicker: "Announcing",
    },
  },
  {
    brand: () => ({ headline: null, kicker: null }),
    draw: thisThat,
    id: "this-that",
    label: "This or that",
    words: {
      body: "Tell us in the comments.",
      headline: "Coffee / Tea",
      kicker: "Pick one",
    },
  },
  {
    brand: (b) => ({ body: b.sentences[0] ?? null, headline: null }),
    draw: qa,
    id: "qa",
    label: "Question and answer",
    words: {
      body: "Most orders arrive within three working days, tracked all the way.",
      headline: "How long does shipping take?",
    },
  },
  {
    brand: (b) => ({ body: b.tagline, headline: null, kicker: null }),
    draw: soon,
    id: "soon",
    label: "Coming soon",
    words: {
      body: "Sign up to hear first.",
      headline: "Spring 2027",
      kicker: "Coming soon",
    },
  },
  {
    brand: () => ({ body: null, cta: null, headline: null, kicker: null }),
    draw: hiring,
    id: "hiring",
    label: "We're hiring",
    words: {
      body: "Full time, hybrid\nGreat team, real impact\nApply by 1 March",
      cta: "Apply now",
      headline: "Senior Product Designer",
      kicker: "We're hiring",
    },
  },
  {
    brand: (b) => ({ body: b.tagline, kicker: b.name }),
    draw: magazine,
    fullBleed: true,
    id: "magazine",
    label: "Magazine cover",
    picture: "photo",
    words: {
      body: "Plus: twelve ideas worth stealing",
      headline: "The new rules of design",
      kicker: "Studio",
    },
  },
  {
    brand: () => ({ body: null, cta: null, headline: null, kicker: null }),
    draw: ticket,
    id: "ticket",
    label: "Ticket",
    words: {
      body: "Main Hall, 7 pm",
      cta: "Admit one",
      headline: "Launch night",
      kicker: "Apr 02",
    },
  },
];
