import {
  ExtrudeGeometry,
  Group,
  type Material,
  QuadraticBezierCurve3,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import {
  at,
  type Builder,
  band,
  lathe,
  type MockupBuild,
  rod,
  roundRectPlane,
  slab,
} from "./mockupParts";
import type { MockupKind } from "./settings";

/**
 * The merch and the stationery: a mug, a water bottle, a tote, a T-shirt,
 * a box, business cards and a letterhead (the signs are in mockupSigns.ts). Drawn from shapes like the devices, in
 * centimetres (fitToSize scales them), facing +z.
 *
 * Here the picture is the brand's artwork, so it is printed onto the
 * object fitted inside a margin rather than cut to fill it, and the object
 * itself takes the Color setting: a brand color, usually.
 */

/** Glaze: glossier as the Gloss setting rises. */
const glazeRoughness = (gloss: number) => Math.max(0.08, 0.55 - gloss * 0.5);

const mug: Builder = (parts, b) => {
  const r = 4;
  const h = 9.5;
  const glaze = parts.colored(b.color, {
    clearcoat: 0.6,
    roughness: glazeRoughness(b.gloss),
  });
  const g = new Group();
  g.add(
    parts.mesh(
      lathe([
        [0, 0],
        [r - 0.35, 0],
        [r - 0.08, 0.15],
        [r, 0.6],
        [r, h - 0.15],
        [r - 0.06, h],
        [r - 0.34, h],
        [r - 0.4, h - 0.2],
        [r - 0.4, 0.9],
        [0, 0.9],
      ]),
      glaze
    )
  );
  const handle = parts.mesh(
    rod(
      [
        [r - 0.3, h - 1.8, 0],
        [r + 2.2, h - 2.1, 0],
        [r + 2.7, h / 2, 0],
        [r + 2.1, 2.4, 0],
        [r - 0.3, 2.1, 0],
      ],
      0.5
    ),
    glaze
  );
  // Handle to the left, so a turn to the right shows it beside the print.
  handle.rotation.y = Math.PI;
  g.add(handle);
  const arc = 2.3;
  const printH = 7;
  const print = parts.mesh(
    band(r + 0.01, printH, arc),
    parts.decal(b.picture, b.aspect, (r * arc) / printH, {
      margin: 0.08,
      roughness: glazeRoughness(b.gloss),
    })
  );
  print.position.y = h / 2 + 0.15;
  g.add(print);
  return g;
};

/** A wide-mouth bottle in clear tinted plastic, its cap in the Finish. */
const bottle: Builder = (parts, b) => {
  const r = 4.5;
  const plastic = parts.colored(b.color, {
    clearcoat: 1,
    roughness: 0.18,
    transmission: 0.55,
  });
  const cap = parts.body(b.finish);
  const g = new Group();
  g.add(
    parts.mesh(
      lathe([
        [0, 0],
        [r - 0.4, 0],
        [r - 0.05, 0.3],
        [r, 0.9],
        [r, 16.4],
        [r - 0.2, 17.4],
        [3.8, 18.2],
        [3.35, 18.6],
        [3.35, 19.6],
        [0, 19.6],
      ]),
      plastic
    ),
    parts.mesh(
      lathe([
        [0, 19.2],
        [3.55, 19.2],
        [3.65, 19.4],
        [3.65, 22.2],
        [3.5, 22.6],
        [0, 22.6],
      ]),
      cap
    )
  );
  // The ridges round the cap, for grip.
  for (let i = 0; i < 4; i += 1) {
    const ridge = parts.mesh(new TorusGeometry(3.66, 0.08, 8, 64), cap);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = 19.9 + i * 0.6;
    g.add(ridge);
  }
  // The tether: a ring on the neck and a loop over the top of the cap.
  const neck = parts.mesh(new TorusGeometry(3.5, 0.22, 10, 64), cap);
  neck.rotation.x = Math.PI / 2;
  neck.position.y = 18.85;
  const loop = parts.mesh(new TorusGeometry(1.3, 0.38, 12, 40), cap);
  loop.position.set(0, 23.6, 0);
  loop.rotation.y = Math.PI / 2;
  g.add(neck, loop);
  const arc = 2.6;
  const printH = 9.5;
  const print = parts.mesh(
    band(r + 0.02, printH, arc),
    parts.decal(b.picture, b.aspect, (r * arc) / printH, {
      margin: 0.03,
      roughness: 0.4,
    })
  );
  print.position.y = 8.6;
  g.add(print);
  return g;
};

const tote: Builder = (parts, b) => {
  const w = 38;
  const h = 40;
  const d = 2.4;
  const weave = parts.weave();
  const cloth = parts.colored(b.color, { bump: weave, roughness: 0.95 });
  const g = new Group();
  g.add(parts.mesh(slab(w, h, d, 0.6, 0.9), cloth));
  for (const z of [d / 2 - 0.3, -d / 2 + 0.3]) {
    g.add(
      parts.mesh(
        rod(
          [
            [-8, h / 2 - 1, z],
            [-7.5, h / 2 + 9, z],
            [0, h / 2 + 15, z],
            [7.5, h / 2 + 9, z],
            [8, h / 2 - 1, z],
          ],
          0.55
        ),
        cloth
      )
    );
  }
  const side = 27;
  g.add(
    at(
      parts.mesh(
        roundRectPlane(side, side, 0),
        parts.decal(b.picture, b.aspect, 1, {
          bump: weave,
          margin: 0.04,
          roughness: 0.9,
        }),
        d / 2 + 0.02
      ),
      0,
      1.5
    )
  );
  return g;
};

/** A T-shirt's outline, laid flat, its collar a dip at the top. */
const teeShape = () => {
  const s = new Shape();
  s.moveTo(-9, 36);
  s.lineTo(-24, 32.5);
  s.lineTo(-37, 21);
  s.lineTo(-30.5, 11.5);
  s.lineTo(-25, 16);
  s.lineTo(-25.5, -36);
  s.quadraticCurveTo(0, -36.8, 25.5, -36);
  s.lineTo(25, 16);
  s.lineTo(30.5, 11.5);
  s.lineTo(37, 21);
  s.lineTo(24, 32.5);
  s.lineTo(9, 36);
  s.quadraticCurveTo(0, 27, -9, 36);
  return s;
};

const tee: Builder = (parts, b) => {
  const depth = 2;
  const bevel = 1.2;
  const geometry = new ExtrudeGeometry(teeShape(), {
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 24,
    depth,
  });
  geometry.translate(0, 0, -depth / 2);
  const weave = parts.weave();
  const cloth = parts.colored(b.color, { bump: weave, roughness: 0.95 });
  const front = depth / 2 + bevel;
  const g = new Group();
  g.add(parts.mesh(geometry, cloth));
  // The collar's rib, standing a little proud of the cloth.
  const collar = new QuadraticBezierCurve3(
    new Vector3(-9.6, 36.6, front - 0.3),
    new Vector3(0, 26, front - 0.3),
    new Vector3(9.6, 36.6, front - 0.3)
  );
  g.add(parts.mesh(new TubeGeometry(collar, 32, 0.7, 10, false), cloth));
  const pw = 28;
  const ph = 22;
  g.add(
    at(
      parts.mesh(
        roundRectPlane(pw, ph, 0),
        parts.decal(b.picture, b.aspect, pw / ph, {
          bump: weave,
          margin: 0.02,
          roughness: 0.9,
        }),
        front + 0.02
      ),
      0,
      12
    )
  );
  return g;
};

/** A shipping box, the mark on its front and on its lid. */
const box: Builder = (parts, b) => {
  const w = 24;
  const h = 14;
  const d = 24;
  const board = parts.colored(b.color, { roughness: 0.85 });
  const g = new Group();
  g.add(parts.mesh(slab(w, h, d, 0.4, 0.25), board));
  g.add(
    parts.mesh(
      roundRectPlane(w - 2, h - 2, 0),
      parts.decal(b.picture, b.aspect, (w - 2) / (h - 2), {
        margin: 0.14,
        roughness: 0.85,
      }),
      d / 2 + 0.02
    )
  );
  const lid = parts.mesh(
    roundRectPlane(w - 4, d - 4, 0),
    parts.decal(b.picture, b.aspect, (w - 4) / (d - 4), {
      margin: 0.18,
      roughness: 0.85,
    })
  );
  lid.rotation.x = -Math.PI / 2;
  lid.position.y = h / 2 + 0.02;
  // The lid's seam, across the top near the front.
  const seam = parts.mesh(
    roundRectPlane(w - 0.4, 0.12, 0),
    parts.plain("#000000", 1)
  );
  seam.rotation.x = -Math.PI / 2;
  seam.position.set(0, h / 2 + 0.03, d / 2 - 0.9);
  (seam.material as Material).opacity = 0.18;
  (seam.material as Material).transparent = true;
  g.add(lid, seam);
  return g;
};

/** Business cards: a short stack in the Color, and one in paper behind. */
const cards: Builder = (parts, b) => {
  const w = 8.9;
  const h = 5.1;
  const t = 0.05;
  const r = 0.12;
  const face = parts.colored(b.color, {
    clearcoat: b.gloss * 0.8,
    roughness: 1 - b.gloss * 0.7,
  });
  const g = new Group();

  const behind = new Group();
  behind.add(
    parts.mesh(slab(w, h, t, r, 0.01), parts.paper()),
    parts.mesh(
      roundRectPlane(w, h, r),
      parts.decal(b.picture, b.aspect, w / h, { margin: 0.14, roughness: 0.8 }),
      t / 2 + 0.002
    )
  );
  behind.position.set(1.7, 1.5, -0.4);
  behind.rotation.z = 0.2;
  g.add(behind);

  const stack = new Group();
  for (let i = 0; i < 5; i += 1) {
    const one = parts.mesh(slab(w, h, t, r, 0.01), face);
    one.position.set(i * 0.03, -i * 0.025, -i * (t + 0.004));
    one.rotation.z = (i % 2 ? 1 : -1) * 0.008 * i;
    stack.add(one);
  }
  stack.add(
    parts.mesh(
      roundRectPlane(w, h, r),
      // A card design is printed edge to edge; anything else sits on the
      // card's color with a slim margin.
      parts.decal(b.picture, b.aspect, w / h, {
        bleed: true,
        margin: 0.08,
        roughness: 1 - b.gloss * 0.7,
      }),
      t / 2 + 0.002
    )
  );
  stack.position.set(-0.9, -0.7, 0);
  stack.rotation.z = -0.08;
  g.add(stack);
  return g;
};

/**
 * The letterhead's sheet. A page-shaped frame is printed whole; a wide one
 * is taken as the mark and drawn as a letter: the mark at the head, a rule in the
 * Color under it, a letter's worth of grey lines, and the address foot.
 */
const letterheadSheet = (b: MockupBuild): HTMLCanvasElement => {
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }
  ctx.fillStyle = "#fbfaf7";
  ctx.fillRect(0, 0, W, H);
  const m = 120;
  const image = b.picture.image as CanvasImageSource | undefined;
  // A frame shaped like a page is the letterhead itself (A4 and US Letter
  // both count): it is printed on the sheet whole, edge to edge.
  if (image && Math.abs(Math.log(b.aspect / (W / H))) < 0.2) {
    const k = Math.max(W / b.aspect, H);
    ctx.drawImage(image, (W - k * b.aspect) / 2, (H - k) / 2, k * b.aspect, k);
    return canvas;
  }
  // Any other upright frame is a page design too, set on the sheet whole.
  if (image && b.aspect < 1.3) {
    const k = Math.min((W - m) / b.aspect, H - m);
    ctx.drawImage(image, (W - k * b.aspect) / 2, (H - k) / 2, k * b.aspect, k);
    return canvas;
  }
  // A wide frame is a mark: it heads a letter drawn below it.
  if (image) {
    const boxW = 480;
    const boxH = 170;
    const k = Math.min(boxW / b.aspect, boxH);
    ctx.drawImage(image, m, m, k * b.aspect, k);
  }
  ctx.fillStyle = b.color;
  ctx.fillRect(m, 330, W - m * 2, 8);
  const line = (x0: number, y0: number, len: number, ink: string) => {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.roundRect(x0, y0, len, 12, 6);
    ctx.fill();
  };
  line(m, 400, 300, "#b4b1aa");
  line(m, 440, 220, "#cfccc5");
  let y = 560;
  const lengths = [0.96, 0.9, 0.98, 0.72, 0, 0.94, 0.99, 0.88, 0.93, 0.6, 0];
  for (let p = 0; p < 2; p += 1) {
    for (const k of lengths) {
      if (k > 0) {
        line(m, y, (W - m * 2) * k, "#cfccc5");
      }
      y += 44;
    }
  }
  line(m, y + 20, 240, "#b4b1aa");
  ctx.fillStyle = b.color;
  ctx.fillRect(m, H - 170, W - m * 2, 2);
  line(m, H - 130, 280, "#b4b1aa");
  line(W - m - 320, H - 130, 320, "#b4b1aa");
  return canvas;
};

const letterhead: Builder = (parts, b) => {
  const w = 21;
  const h = 29.7;
  const d = 0.02;
  const g = new Group();
  const under = new Group();
  under.add(parts.mesh(slab(w, h, d, 0.02, 0.005), parts.paper()));
  under.position.set(2.2, -1.4, -0.06);
  under.rotation.z = -0.07;
  g.add(
    under,
    parts.mesh(slab(w, h, d, 0.02, 0.005), parts.paper()),
    parts.mesh(
      roundRectPlane(w, h, 0.02),
      parts.drawn(letterheadSheet(b), b.gloss),
      d / 2 + 0.002
    )
  );
  return g;
};

export const MERCH_BUILDERS: Record<
  Extract<
    MockupKind,
    "bottle" | "box" | "cards" | "letterhead" | "mug" | "tee" | "tote"
  >,
  Builder
> = {
  bottle,
  box,
  cards,
  letterhead,
  mug,
  tee,
  tote,
};
