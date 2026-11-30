import {
  Box3,
  ExtrudeGeometry,
  Group,
  MathUtils,
  type Object3D,
  Path,
  Vector3,
} from "three";
import { MERCH_BUILDERS } from "./mockupMerch";
import {
  MOCKUP_SIZE,
  type MockupBuild,
  Parts,
  roundRect,
  roundRectPlane,
  sheet,
  slab,
  traceRoundRect,
} from "./mockupParts";
import { SIGN_BUILDERS } from "./mockupSigns";
import { kindInfo, type MockupKind } from "./settings";

/**
 * The Mockup Studio's objects, drawn from plain shapes rather than loaded
 * models: a phone, a tablet, a laptop, a monitor, a poster, a framed print
 * and a card, and the merch and signs in mockupMerch.ts. Each is built facing the camera (+z), centred, and scaled so
 * its longer side is MOCKUP_SIZE, which is what the camera is fitted to.
 *
 * The picture goes on as a texture: on a device's screen it is lit by
 * nothing (a screen gives its own light, so its colors are the file's), and
 * on paper it is lit like the paper.
 */

/** A phone or a tablet: a rounded slab, a black glass face, the screen. */
const handheld = (parts: Parts, b: MockupBuild, phone: boolean) => {
  const window = kindInfo(b.kind).screen ?? 0.5;
  const sh = 2;
  const sw = sh * window;
  const bezel = phone ? 0.045 : 0.1;
  const rim = phone ? 0.014 : 0.01;
  const depth = phone ? 0.1 : 0.075;
  const gw = sw + bezel * 2;
  const gh = sh + bezel * 2;
  const radius = phone ? 0.17 : 0.11;
  const g = new Group();
  g.add(
    parts.mesh(
      slab(gw + rim * 2, gh + rim * 2, depth, radius + rim, 0.012),
      parts.body(b.finish)
    ),
    parts.mesh(
      roundRectPlane(gw, gh, radius),
      parts.glass(),
      depth / 2 + 0.0008
    ),
    parts.mesh(
      roundRectPlane(sw, sh, phone ? radius - bezel * 0.8 : 0.04),
      parts.screen(b.picture, b.aspect, window),
      depth / 2 + 0.0016
    )
  );
  const camera = phone
    ? roundRectPlane(0.3, 0.085, 0.0425)
    : roundRectPlane(0.025, 0.025, 0.0125);
  const dot = parts.mesh(camera, parts.glass(), depth / 2 + 0.0024);
  dot.position.y = phone ? sh / 2 - 0.085 : sh / 2 + bezel / 2;
  g.add(dot);
  return g;
};

const laptop = (parts: Parts, b: MockupBuild) => {
  const window = kindInfo("laptop").screen ?? 1.6;
  const sw = 2.84;
  const sh = sw / window;
  const lidW = sw + 0.16;
  const lidH = sh + 0.22;
  const lidD = 0.045;
  const baseD = 2.05;
  const baseH = 0.075;
  const body = parts.body(b.finish);
  const g = new Group();

  // The base lies flat: built as a slab facing up.
  const base = parts.mesh(slab(lidW, baseD, baseH, 0.08, 0.01), body);
  base.rotation.x = -Math.PI / 2;
  base.position.y = baseH / 2;
  const keys = parts.mesh(
    roundRectPlane(lidW - 0.3, 0.95, 0.03),
    parts.glass()
  );
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, baseH + 0.0008, -baseD / 2 + 0.62);
  const pad = parts.mesh(
    roundRectPlane(1.05, 0.64, 0.04),
    parts.body(b.finish === "black" ? "black" : "silver")
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, baseH + 0.0008, baseD / 2 - 0.45);
  g.add(base, keys, pad);

  // The lid turns about the base's back edge; at 90 it stands upright.
  const hinge = new Group();
  hinge.position.set(0, baseH, -baseD / 2 + 0.02);
  hinge.rotation.x = -MathUtils.degToRad(b.lid - 90);
  const lid = new Group();
  lid.position.set(0, lidH / 2, lidD / 2);
  lid.add(
    parts.mesh(slab(lidW, lidH, lidD, 0.07, 0.008), body),
    parts.mesh(
      roundRectPlane(lidW - 0.02, lidH - 0.02, 0.065),
      parts.glass(),
      lidD / 2 + 0.0008
    )
  );
  const screen = parts.mesh(
    roundRectPlane(sw, sh, 0.01),
    parts.screen(b.picture, b.aspect, window),
    lidD / 2 + 0.0016
  );
  screen.position.y = 0.03;
  lid.add(screen);
  hinge.add(lid);
  g.add(hinge);
  return g;
};

const monitor = (parts: Parts, b: MockupBuild) => {
  const window = kindInfo("monitor").screen ?? 16 / 9;
  const sw = 3.1;
  const sh = sw / window;
  const pw = sw + 0.1;
  const ph = sh + 0.2;
  const pd = 0.06;
  const body = parts.body(b.finish);
  const g = new Group();
  const panel = new Group();
  panel.add(
    parts.mesh(slab(pw, ph, pd, 0.05, 0.01), body),
    parts.mesh(
      roundRectPlane(pw - 0.02, ph - 0.02, 0.04),
      parts.glass(),
      pd / 2 + 0.0008
    )
  );
  const screen = parts.mesh(
    roundRectPlane(sw, sh, 0.005),
    parts.screen(b.picture, b.aspect, window),
    pd / 2 + 0.0016
  );
  screen.position.y = 0.05;
  panel.add(screen);
  panel.position.y = 1.15;
  const neck = parts.mesh(slab(0.26, 1.0, 0.07, 0.03, 0.01), body);
  neck.position.set(0, 0.55, -0.1);
  const foot = parts.mesh(slab(1.1, 0.7, 0.04, 0.12, 0.008), body);
  foot.rotation.x = -Math.PI / 2;
  foot.position.set(0, 0.02, -0.05);
  g.add(panel, neck, foot);
  return g;
};

const poster = (parts: Parts, b: MockupBuild) => {
  const { w, h } = sheet(b.aspect, 2);
  const d = 0.006;
  const g = new Group();
  g.add(
    parts.mesh(slab(w, h, d, 0.002, 0.001), parts.paper()),
    parts.mesh(
      roundRectPlane(w, h, 0.002),
      parts.print(b.picture, b.aspect, w / h, b.gloss),
      d / 2 + 0.0006
    )
  );
  return g;
};

const card = (parts: Parts, b: MockupBuild) => {
  const { w, h } = sheet(b.aspect, 2);
  const d = 0.022;
  const r = 0.05;
  const g = new Group();
  g.add(
    parts.mesh(slab(w, h, d, r, 0.004), parts.paper()),
    parts.mesh(
      roundRectPlane(w, h, r),
      parts.print(b.picture, b.aspect, w / h, b.gloss),
      d / 2 + 0.0006
    )
  );
  return g;
};

const framed = (parts: Parts, b: MockupBuild) => {
  const { w, h } = sheet(b.aspect, 1.55);
  const mat = 0.2;
  const rail = 0.1;
  const depth = 0.08;
  const ow = w + mat * 2 + rail * 2;
  const oh = h + mat * 2 + rail * 2;
  const outline = roundRect(ow, oh, 0.006);
  outline.holes.push(
    traceRoundRect(new Path(), w + mat * 2, h + mat * 2, 0.002)
  );
  const frameGeometry = new ExtrudeGeometry(outline, {
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    depth: depth - 0.012,
  });
  frameGeometry.translate(0, 0, -depth / 2 + 0.006);
  const g = new Group();
  const back = parts.mesh(
    roundRectPlane(w + mat * 2, h + mat * 2, 0.002),
    parts.paper(),
    -depth / 2 + 0.02
  );
  g.add(
    parts.mesh(frameGeometry, parts.body(b.finish)),
    back,
    parts.mesh(
      roundRectPlane(w, h, 0.001),
      parts.print(b.picture, b.aspect, w / h, b.gloss),
      -depth / 2 + 0.021
    )
  );
  return g;
};

const BUILDERS: Record<MockupKind, (parts: Parts, b: MockupBuild) => Group> = {
  ...MERCH_BUILDERS,
  ...SIGN_BUILDERS,
  // Drawn stand-ins for the kinds that are real models (deviceModels.ts),
  // shown while the file loads or when it can't be read.
  bottleSport: MERCH_BUILDERS.bottle,
  card,
  framed,
  laptop,
  monitor,
  mugDiner: MERCH_BUILDERS.mug,
  phone: (parts, b) => handheld(parts, b, true),
  phoneAir: (parts, b) => handheld(parts, b, true),
  phonePro: (parts, b) => handheld(parts, b, true),
  poster,
  tablet: (parts, b) => handheld(parts, b, false),
  tablet13: (parts, b) => handheld(parts, b, false),
};

export interface MockupObject {
  dispose: () => void;
  group: Group;
}

/** `inner` centred and scaled so its longer side is MOCKUP_SIZE, in a holder. */
export const fitToSize = (inner: Object3D): Group => {
  inner.updateMatrixWorld(true);
  const box = new Box3().setFromObject(inner);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  const k = MOCKUP_SIZE / Math.max(size.x, size.y, 0.001);
  inner.position.sub(centre).multiplyScalar(k);
  inner.scale.multiplyScalar(k);
  const group = new Group();
  group.add(inner);
  return group;
};

/** The object, centred and fitted to MOCKUP_SIZE on its longer side. */
export const buildMockup = (b: MockupBuild): MockupObject => {
  const parts = new Parts();
  const group = fitToSize(BUILDERS[b.kind](parts, b));
  return { dispose: () => parts.dispose(), group };
};
