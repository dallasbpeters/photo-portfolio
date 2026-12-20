import { rect, said, setText, star } from "./layoutKit";
import { footer, kicker, placed, placedAt, stack } from "./layoutParts";
import { type Layout, type LayoutKit, layoutsTool, pill } from "./layoutTool";
import { MORE_LAYOUTS } from "./moreLayouts";
import { photoArea, photoGap } from "./photoArea";
import { PHOTO_GRID } from "./photoGrid";
import { photoShade, SHADE_PARAMS, SHADE_SECTION } from "./photoShade";
import { raw } from "./tape";

const quote: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  // On a banner the mark stands beside the words; elsewhere, above them.
  const x = k.wide ? m + u * 20 : m;
  const y = k.wide ? m : m + u * 20;
  const w = W - x - m;
  // The mark goes with the words wherever Text position puts them.
  const block = placed(k, y, H - y - m - u * 6, (y0) => {
    // Beside the words on a banner; above them, lined up with them, elsewhere.
    const align = k.wide ? "left" : String(k.v.textAlign || "left");
    const mark = setText(k.display, "\u201c", {
      align: align === "center" || align === "right" ? align : "left",
      // A decoration: the Decoration color when one is picked, the accent when not.
      fill: c.decor ?? c.accent,
      size: u * 32,
      w: k.wide ? u * 20 : W - m * 2 + u * 2,
      x: m - u,
      y: y0 - (k.wide ? u * 6 : u * 26),
    });
    const words = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.08,
      maxH: H - y - m - u * 16,
      size: u * 10,
      w,
      x,
      y: y0,
    });
    const byY = y0 + words.h + u * 4;
    const by = setText(
      k.body,
      said(k.v, "body") && `\u2014 ${said(k.v, "body")}`,
      {
        fill: k.c.text ?? c.muted,
        maxLines: 3,
        size: u * 3.6,
        w,
        x,
        y: byY,
      }
    );
    return {
      h: (by.h ? byY + by.h : y0 + words.h) - y0,
      svg: mark.svg + words.svg + by.svg,
    };
  });
  return block.svg + footer(k);
};

const announce: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  const w = k.wide ? W * 0.62 : W - m * 2;
  // Clear of the button along the foot.
  const foot = H - m - u * 11.2;
  const words = placed(k, m, foot - m, (y0) => {
    const top = kicker(k, m, y0, w);
    const headY = y0 + (top.h ? top.h + u * 4 : 0);
    const head = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.02,
      maxH: foot - headY,
      size: u * 14,
      w,
      x: m,
      y: headY,
    });
    const bodyY = headY + head.h + u * 4;
    const body = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: foot - bodyY,
      maxLines: k.wide ? 2 : 4,
      size: u * 3.8,
      w: Math.min(w, u * 80),
      x: m,
      y: bodyY,
    });
    return {
      h: (body.h ? bodyY + body.h : headY + head.h) - y0,
      svg: top.svg + head.svg + body.svg,
    };
  });
  const cta = pill(k, said(k.v, "cta"), m, H - m - u * 8.2, c.accent, c.ground);
  const handle = setText(k.small, said(k.v, "handle"), {
    align: "right",
    fill: c.muted,
    maxLines: 1,
    size: u * 2.8,
    w: W - m * 2 - cta.w - u * 4,
    x: m + cta.w + u * 4,
    y: H - m - u * 5.6,
  });
  return words.svg + cta.svg + handle.svg;
};

const photoTop: (k: LayoutKit) => string = (k) => {
  const { c, m, W, H, u } = k;
  const empty = c.muted;
  if (k.wide) {
    // The Layout section's photo size moves the split.
    const pw = W * Math.min(0.8, 0.5 * k.picShare);
    const pic = photoArea(k, { h: H, w: pw, x: 0, y: 0 }, empty);
    const box = { h: H - m * 2, w: W - pw - m * 2, x: pw + m, y: m };
    return pic + stack(k, box, u * 11);
  }
  const ph = H * Math.min(0.85, (H > W * 1.4 ? 0.58 : 0.55) * k.picShare);
  const pic = photoArea(k, { h: ph, w: W, x: 0, y: 0 }, empty);
  const box = {
    h: H - ph - m * 2 - u * 5,
    w: W - m * 2,
    x: m,
    y: ph + m * 0.8,
  };
  return pic + stack(k, box, u * 8) + footer(k);
};

const photoFull: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  const pic = photoArea(k, { h: H, w: W, x: 0, y: 0 }, c.ink);
  const shade = photoShade(k, 0.6);
  const w = k.wide ? W * 0.6 : W - m * 2;
  const style = {
    fill: k.c.head ?? "#ffffff",
    lead: 1.04,
    maxH: H * 0.6,
    size: u * 11,
    w,
    x: m,
  };
  const bodyStyle = {
    fill: k.c.text ?? "#ffffffdd",
    lead: 1.4,
    maxLines: 3,
    size: u * 3.4,
    w,
    x: m,
  };
  // The words sit on the foot line, or where Text position puts them.
  const words = placedAt(k, "bottom", m, H - m * 2 - u * 6, (y0) => {
    // On a photo the accent can't be trusted to show; white can.
    const top = kicker(k, m, y0, w, "#ffffffcc");
    const headY = y0 + (top.h ? top.h + u * 3 : 0);
    const head = setText(k.head, said(k.v, "headline"), {
      keep: true,
      ...style,
      y: headY,
    });
    const bodyY = headY + head.h + (head.h ? u * 3 : 0);
    const body = setText(k.body, said(k.v, "body"), {
      ...bodyStyle,
      y: bodyY,
    });
    return {
      h: (body.h ? bodyY + body.h : headY + head.h) - y0,
      svg: top.svg + head.svg + body.svg,
    };
  });
  return pic + shade + words.svg + footer(k, k.c.text ?? "#ffffffcc");
};

const split: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  if (H > W) {
    return photoTop(k);
  }
  const pw = W * Math.min(0.8, 0.5 * k.picShare);
  const pic = photoArea(k, { h: H, w: pw, x: W - pw, y: 0 }, c.accent);
  const box = { h: H - m * 2 - u * 6, w: W - pw - m * 2, x: m, y: m };
  return pic + stack(k, box, u * 9) + footer(k);
};

const event: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  const side = u * 28;
  const block = rect(m, m, side, side, c.accent);
  const date = setText(k.kick, said(k.v, "kicker"), {
    align: "center",
    fill: k.c.kicker ?? c.ground,
    lead: 1,
    maxH: side - u * 6,
    size: u * 8,
    upper: true,
    w: side - u * 4,
    x: m + u * 2,
    y: m + u * 4,
  });
  const x = k.wide ? m + side + u * 6 : m;
  const y = k.wide ? m : m + side + u * 6;
  const w = W - x - m;
  const foot = H - m - (said(k.v, "cta") ? u * 11 : 0);
  const words = placed(k, y, foot - y, (y0) => {
    const head = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.04,
      maxH: H - y - m - u * 22,
      size: u * 10,
      w,
      x,
      y: y0,
    });
    const whereY = y0 + head.h + u * 3;
    const where = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: foot - whereY,
      maxLines: 3,
      size: u * 3.6,
      w,
      x,
      y: whereY,
    });
    return {
      h: (where.h ? whereY + where.h : y0 + head.h) - y0,
      svg: head.svg + where.svg,
    };
  });
  const cta = pill(k, said(k.v, "cta"), x, H - m - u * 8.2, c.accent, c.ground);
  return block + date.svg + words.svg + cta.svg;
};

/** The most faces a testimonial shows in its row. */
const MAX_FACES = 5;

const testimonial: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  const stars = Array.from({ length: 5 }, (_, i) =>
    star(m + u * 2.4 + i * u * 5.6, m + u * 2.4, u * 2.4, c.accent)
  ).join("");
  const face = u * 11 * k.picShare;
  const footY = H - m - face;
  const wordsY = m + u * 10;
  const words = placed(k, wordsY, footY - u * 4 - wordsY, (y0) =>
    setText(k.head, `“${said(k.v, "headline")}”`, {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1.12,
      maxH: footY - u * 4 - wordsY,
      size: u * 7.6,
      w: W - m * 2,
      x: m,
      y: y0,
    })
  );
  // One face, or a row of them when there are more photos.
  const faces = Math.max(1, Math.min(MAX_FACES, k.photos.length));
  const row = faces * face + (faces - 1) * photoGap(k);
  const avatar = photoArea(
    k,
    { h: face, w: row, x: m, y: footY },
    c.muted,
    "circle",
    0,
    "cover",
    k.photos.slice(0, MAX_FACES)
  );
  const nameX = m + row + u * 4;
  const name = setText(k.body, said(k.v, "body"), {
    fill: k.c.text ?? c.ink,
    maxLines: 2,
    size: u * 3.6,
    w: W - m - nameX,
    x: nameX,
    y: footY + u * 1.6,
  });
  const handle = setText(k.small, said(k.v, "handle"), {
    fill: c.muted,
    maxLines: 1,
    size: u * 2.8,
    w: W - m - nameX,
    x: nameX,
    y: footY + u * 1.6 + name.h + u * 1.2,
  });
  return stars + words.svg + avatar + name.svg + handle.svg;
};

const carousel: (k: LayoutKit) => string = (k) => {
  const { c, m, u, W, H } = k;
  const index = setText(k.small, said(k.v, "kicker"), {
    align: "right",
    fill: k.c.kicker ?? c.muted,
    maxLines: 1,
    size: u * 3,
    track: 0.08,
    w: W - m * 2,
    x: m,
    y: m,
  });
  const top = m + u * 14;
  const foot = H - m - u * 7;
  const words = placed(k, top, foot - top, (y0) => {
    const head = setText(k.head, said(k.v, "headline"), {
      fill: k.c.head ?? c.ink,
      keep: true,
      lead: 1,
      maxH: Math.min(H * 0.56, H - m * 2 - u * 22),
      size: u * 16,
      w: W - m * 2,
      x: m,
      y: y0,
    });
    const bodyY = y0 + head.h + u * 4;
    const body = setText(k.body, said(k.v, "body"), {
      fill: k.c.text ?? c.muted,
      lead: 1.35,
      maxH: foot - bodyY,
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
  const label = said(k.v, "cta");
  const size = u * 3.4;
  const labelW = k.body ? k.body.getAdvanceWidth(label, size) : 0;
  const ax = W - m - u * 6;
  const ay = H - m - size * 0.4;
  const arrow = label
    ? raw(
        `<path d="M${ax} ${ay}h${u * 5}m-${u * 1.8} -${u * 1.8}l${u * 1.8} ${u * 1.8}l-${u * 1.8} ${u * 1.8}" stroke="${c.accent}" stroke-width="${u * 0.6}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
      )
    : "";
  const swipe = setText(k.plain, label, {
    fill: c.accent,
    maxLines: 1,
    size,
    w: labelW + 1,
    x: ax - u * 2 - labelW,
    y: H - m - size,
  });
  return index.svg + words.svg + swipe.svg + arrow + footer(k);
};

export const SOCIAL_LAYOUTS: Layout[] = [
  {
    draw: announce,
    id: "announce",
    label: "Announcement",
    words: {
      body: "Twelve new prints from the autumn sessions, in editions of fifty.",
      cta: "Shop the drop",
      headline: "The autumn collection is here",
      kicker: "New this week",
    },
  },
  {
    brand: (b) => ({ body: b.name, headline: b.sentences[0] ?? b.tagline }),
    draw: quote,
    id: "quote",
    label: "Quote card",
    words: {
      body: "Dorothea Lange",
      headline: "A camera is a tool for learning how to see without a camera.",
    },
  },
  {
    brand: (b) => ({ headline: b.tagline ?? b.headline }),
    draw: photoTop,
    id: "photo-caption",
    label: "Photo and caption",
    picture: "photo",
    words: {
      body: "Shot at first light on the north shore, the morning the fog lifted.",
      headline: "Low tide, Lake Superior",
      kicker: "From the archive",
    },
  },
  {
    draw: photoFull,
    fullBleed: true,
    id: "photo-full",
    label: "Full-bleed photo",
    picture: "photo",
    words: {
      body: "Twelve frames from one evening on the north shore.",
      headline: "Where the light goes at dusk",
      kicker: "Series 04",
    },
  },
  PHOTO_GRID,
  {
    draw: split,
    id: "split",
    label: "Split: words and photo",
    picture: "photo",
    words: {
      body: "A slow walk through the city's oldest market, one frame at a time.",
      headline: "Saturday at the market",
      kicker: "Behind the lens",
    },
  },
  {
    brand: (b) => ({ body: null, cta: b.cta, headline: null, kicker: null }),
    draw: event,
    id: "event",
    label: "Event",
    words: {
      body: "The Hive Gallery, 7–10 pm. Free entry, prints on the wall.",
      cta: "RSVP",
      headline: "Opening night: Field Notes",
      kicker: "Mar 14",
    },
  },
  {
    brand: () => ({ body: null, headline: null }),
    draw: testimonial,
    id: "testimonial",
    label: "Testimonial",
    usesPicture: true,
    words: {
      body: "Jordan Ellis",
      headline:
        "The prints arrived perfectly packed and look even better on the wall.",
    },
  },
  {
    brand: () => ({ cta: null, kicker: null }),
    draw: carousel,
    id: "carousel",
    label: "Carousel cover",
    words: {
      body: "Five settings to try before you buy another lens.",
      cta: "Swipe",
      headline: "Shoot better at night",
      kicker: "01 / 05",
    },
  },
];

export const socialLayoutsTool = layoutsTool({
  blurb:
    "Post layouts (announcement, quote, photo and caption, event, testimonial, carousel cover) in the brand's colors and type, at any size. Words stay editable.",
  brandOnly: true,
  extraParams: SHADE_PARAMS,
  id: "social-layouts",
  layouts: [...SOCIAL_LAYOUTS, ...MORE_LAYOUTS],
  name: "Social Layouts",
  photoBehind: true,
  sections: [SHADE_SECTION],
  uniformType: true,
});
