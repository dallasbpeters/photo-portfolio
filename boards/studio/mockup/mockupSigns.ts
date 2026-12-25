import { CylinderGeometry, Group, TorusGeometry } from "three";
import {
  at,
  type Builder,
  type Parts,
  rod,
  roundRectPlane,
  slab,
} from "./mockupParts";
import type { MockupKind } from "./settings";

/**
 * The signs: a hanging blade sign, a shopfront with the mark on its fascia,
 * and a billboard. Drawn in centimetres like the merch, facing +z, the board
 * in the Color and the metalwork or joinery in the Finish.
 */

/** A blade sign: a board hung from a bracket that stands off the wall. */
const blade: Builder = (parts, b) => {
  const metal = parts.body(b.finish);
  const board = parts.colored(b.color, { clearcoat: 0.3, roughness: 0.5 });
  const side = 24;
  const d = 1.6;
  const reach = 32;
  const barY = side / 2 + 4;
  const g = new Group();

  // The wall plate, its face to the right, where the bar comes out of it.
  const plate = parts.mesh(slab(4, 12, 0.6, 0.4, 0.1), metal);
  plate.rotation.y = Math.PI / 2;
  plate.position.set(-reach / 2 - 0.3, barY - 3.5, 0);
  g.add(plate);
  const bar = parts.mesh(new CylinderGeometry(0.45, 0.45, reach, 16), metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = barY;
  const brace = parts.mesh(
    rod(
      [
        [-reach / 2, barY - 8, 0],
        [-reach / 2 + 7, barY - 5.5, 0],
        [-reach / 2 + 13, barY - 0.4, 0],
      ],
      0.3
    ),
    metal
  );
  const finial = parts.mesh(new CylinderGeometry(0.7, 0.7, 1.4, 16), metal);
  finial.rotation.z = Math.PI / 2;
  finial.position.set(reach / 2, barY, 0);
  g.add(bar, brace, finial);

  const cx = 3;
  for (const x of [cx - side / 2 + 3, cx + side / 2 - 3]) {
    const link = parts.mesh(new TorusGeometry(0.9, 0.16, 8, 24), metal);
    link.position.set(x, barY - 1.2, 0);
    link.rotation.y = Math.PI / 2;
    const hook = parts.mesh(new CylinderGeometry(0.14, 0.14, 1.6, 8), metal);
    hook.position.set(x, side / 2 + 0.8, 0);
    g.add(link, hook);
  }
  g.add(
    at(parts.mesh(slab(side, side, d, 1.2, 0.3), board), cx, 0),
    at(
      parts.mesh(
        roundRectPlane(side, side, 1.2),
        parts.decal(b.picture, b.aspect, 1, { margin: 0.13, roughness: 0.5 }),
        d / 2 + 0.02
      ),
      cx,
      0
    )
  );
  return g;
};

/** A swan-neck lamp over a fascia, its shade pointing down at the board. */
const lamp = (parts: Parts, x: number, top: number, out: number) => {
  const black = parts.plain("#1d1d1f", 0.45, 0.6);
  const g = new Group();
  g.add(
    parts.mesh(
      rod(
        [
          [x, top, 0.5],
          [x, top + 3, 1.5],
          [x, top + 3.6, out - 2.5],
          [x, top + 2.4, out],
        ],
        0.22
      ),
      black
    )
  );
  const shade = parts.mesh(new CylinderGeometry(0.5, 1.6, 1.8, 24, 1), black);
  shade.position.set(x, top + 1.6, out);
  const plate = parts.mesh(new CylinderGeometry(0.7, 0.7, 0.4, 16), black);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(x, top, 0.3);
  g.add(shade, plate);
  return g;
};

/**
 * A shopfront: the fascia board over the window in the Color with the mark
 * on it, glazing and a door below in the Finish, swan-neck lamps above.
 */
const fascia: Builder = (parts, b) => {
  const W = 60;
  const joinery = parts.body(b.finish);
  const wall = parts.plain("#e7e2d8", 0.92);
  const glass = parts.plain("#2c3438", 0.06, 0.2);
  const board = parts.colored(b.color, { clearcoat: 0.4, roughness: 0.45 });
  const g = new Group();

  // The wall the shop is set into.
  g.add(at(parts.mesh(slab(W + 8, 48, 1, 0, 0.05), wall, -0.5), 0, 1));

  // The fascia: a board standing proud, with a moulding along its top.
  const fh = 10;
  const fy = 15;
  g.add(
    at(parts.mesh(slab(W, fh, 2.4, 0.15, 0.2), board, 1.2), 0, fy),
    at(
      parts.mesh(slab(W + 1.6, 1.2, 3.4, 0.1, 0.2), joinery, 1.7),
      0,
      fy + fh / 2 + 0.6
    ),
    at(
      parts.mesh(
        roundRectPlane(W - 1, fh - 0.6, 0),
        parts.decal(b.picture, b.aspect, (W - 1) / (fh - 0.6), {
          margin: 0.07,
          roughness: 0.45,
        }),
        2.42
      ),
      0,
      fy
    )
  );

  // The shopfront below: a frame, two panes, a door, a stall riser.
  const top = fy - fh / 2;
  const foot = -22;
  const fw = W;
  const fhgt = top - foot;
  const frame = (w: number, h: number, x: number, y: number, z = 0.6) =>
    g.add(at(parts.mesh(slab(w, h, 1.6, 0, 0.1), joinery, z), x, y));
  frame(fw, 1.4, 0, top - 0.7);
  frame(fw, 4, 0, foot + 2);
  frame(1.4, fhgt, -fw / 2 + 0.7, foot + fhgt / 2);
  frame(1.4, fhgt, fw / 2 - 0.7, foot + fhgt / 2);
  const doorW = 12;
  const doorX = fw / 2 - 1.4 - doorW / 2 - 2;
  frame(1.4, fhgt, doorX - doorW / 2 - 0.7, foot + fhgt / 2);
  frame(1.4, fhgt, doorX + doorW / 2 + 0.7, foot + fhgt / 2);
  const paneL = -fw / 2 + 1.4;
  const paneR = doorX - doorW / 2 - 1.4;
  const mid = (paneL + paneR) / 2;
  frame(1, fhgt - 5.4, mid, foot + 4 + (fhgt - 5.4) / 2);
  const glassH = fhgt - 5.4;
  const glassY = foot + 4 + glassH / 2;
  g.add(
    at(
      parts.mesh(roundRectPlane(paneR - paneL, glassH, 0), glass, 0.3),
      mid,
      glassY
    )
  );
  // The door: a glazed leaf in a heavier frame, and a pull.
  const door = new Group();
  door.add(
    at(parts.mesh(slab(doorW, fhgt - 1.4, 1.2, 0, 0.1), joinery, 0.4), 0, 0),
    at(parts.mesh(roundRectPlane(doorW - 3, fhgt - 9, 0), glass, 1.02), 0, 1.6)
  );
  const pull = parts.mesh(
    new CylinderGeometry(0.25, 0.25, 7, 12),
    parts.plain("#c9c4b8", 0.3, 0.9)
  );
  pull.position.set(-doorW / 2 + 1.8, 0, 2);
  door.add(pull);
  door.position.set(doorX, foot + (fhgt - 1.4) / 2, 0);
  g.add(door);

  g.add(
    lamp(parts, -W / 3, fy + fh / 2 + 3, 5),
    lamp(parts, W / 3, fy + fh / 2 + 3, 5)
  );
  return g;
};

/** A billboard on one post, the picture filling it when it is the shape. */
const billboard: Builder = (parts, b) => {
  const w = 48;
  const h = 16;
  const metal = parts.body(b.finish);
  const face = parts.colored(b.color, { roughness: 0.7 });
  const g = new Group();
  g.add(
    parts.mesh(slab(w + 2, h + 2, 1.4, 0.2, 0.2), metal),
    parts.mesh(roundRectPlane(w, h, 0), face, 0.72),
    parts.mesh(
      roundRectPlane(w, h, 0),
      parts.decal(b.picture, b.aspect, w / h, {
        bleed: true,
        margin: 0.1,
        roughness: 0.7,
      }),
      0.74
    )
  );
  // The walkway along its foot, and the lamps over its head.
  const walk = parts.mesh(slab(w + 2, 3, 0.3, 0, 0.05), metal);
  walk.rotation.x = -Math.PI / 2;
  walk.position.set(0, -h / 2 - 1.2, 1.6);
  g.add(walk);
  for (const x of [-w / 3, 0, w / 3]) {
    const arm = parts.mesh(
      rod(
        [
          [x, h / 2 + 1, 0],
          [x, h / 2 + 2.6, 1.6],
          [x, h / 2 + 2.6, 4],
        ],
        0.18
      ),
      metal
    );
    const head = parts.mesh(slab(2.6, 0.8, 1.4, 0.2, 0.1), metal);
    head.position.set(x, h / 2 + 2.4, 4.2);
    head.rotation.x = 0.5;
    g.add(arm, head);
  }
  const post = parts.mesh(new CylinderGeometry(1.4, 1.6, 22, 24), metal);
  post.position.set(0, -h / 2 - 12, -1.6);
  const brace = parts.mesh(slab(w * 0.6, 1.2, 1, 0, 0.1), metal);
  brace.position.set(0, -h / 2 - 1.8, -1.2);
  g.add(post, brace);
  return g;
};

export const SIGN_BUILDERS: Record<
  Extract<MockupKind, "billboard" | "blade" | "fascia">,
  Builder
> = { billboard, blade, fascia };
