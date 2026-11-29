import {
  Box3,
  type BufferGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  Path,
  Shape,
  ShapeGeometry,
  type Texture,
  Vector3,
} from "three";
import { kindInfo, type MockupFinish, type MockupKind } from "./settings";

/**
 * The Mockup Studio's objects, drawn from plain shapes rather than loaded
 * models: a phone, a tablet, a laptop, a monitor, a poster, a framed print
 * and a card. Each is built facing the camera (+z), centred, and scaled so
 * its longer side is MOCKUP_SIZE, which is what the camera is fitted to.
 *
 * The picture goes on as a texture: on a device's screen it is lit by
 * nothing (a screen gives its own light, so its colors are the file's), and
 * on paper it is lit like the paper.
 */

export const MOCKUP_SIZE = 2;

export const BODY: Record<
  MockupFinish,
  { color: string; metalness: number; roughness: number }
> = {
  black: { color: "#2b2b2e", metalness: 0.7, roughness: 0.34 },
  blue: { color: "#b9cfe2", metalness: 0.8, roughness: 0.3 },
  gold: { color: "#e2cdae", metalness: 0.85, roughness: 0.3 },
  oak: { color: "#a8784a", metalness: 0, roughness: 0.72 },
  silver: { color: "#d8d9dc", metalness: 0.85, roughness: 0.28 },
  white: { color: "#f1f0ec", metalness: 0, roughness: 0.45 },
};

export interface MockupBuild {
  /** The picture's shape, width over height. */
  aspect: number;
  finish: MockupFinish;
  /** Paper sheen, 0 matte .. 1 gloss. */
  gloss: number;
  kind: MockupKind;
  /** A laptop's lid, in degrees open from shut. */
  lid: number;
  picture: Texture;
}

/** Traces a rounded rectangle, centred on the origin, into `into`. */
const traceRoundRect = (into: Path, w: number, h: number, r: number) => {
  const x = -w / 2;
  const y = -h / 2;
  const k = Math.min(r, w / 2, h / 2);
  into.moveTo(x + k, y);
  into.lineTo(x + w - k, y);
  into.quadraticCurveTo(x + w, y, x + w, y + k);
  into.lineTo(x + w, y + h - k);
  into.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  into.lineTo(x + k, y + h);
  into.quadraticCurveTo(x, y + h, x, y + h - k);
  into.lineTo(x, y + k);
  into.quadraticCurveTo(x, y, x + k, y);
  return into;
};

/** A rounded rectangle's outline, centred on the origin. */
const roundRect = (w: number, h: number, r: number): Shape => {
  const shape = new Shape();
  traceRoundRect(shape, w, h, r);
  return shape;
};

/** A flat rounded rectangle whose texture runs 0..1 across it. */
export const roundRectPlane = (
  w: number,
  h: number,
  r: number
): BufferGeometry => {
  const geometry = new ShapeGeometry(roundRect(w, h, r), 8);
  const pos = geometry.attributes.position;
  const { uv } = geometry.attributes;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  }
  uv.needsUpdate = true;
  return geometry;
};

/** A rounded slab `d` deep, its front face at z = d / 2. */
const slab = (w: number, h: number, d: number, r: number, bevel = 0.008) => {
  const b = Math.min(bevel, d / 3);
  const geometry = new ExtrudeGeometry(
    roundRect(w - b * 2, h - b * 2, Math.max(0.001, r - b)),
    {
      bevelEnabled: b > 0,
      bevelSegments: 3,
      bevelSize: b,
      bevelThickness: b,
      curveSegments: 10,
      depth: Math.max(0.0005, d - b * 2),
    }
  );
  geometry.translate(0, 0, -d / 2 + b);
  return geometry;
};

/**
 * The picture's texture fitted to cover a window of shape `window`, cut at
 * its sides or its top and foot, never stretched. A copy, so each window
 * fits it its own way.
 */
export const coverFit = (picture: Texture, aspect: number, window: number) => {
  const t = picture.clone();
  if (aspect > window) {
    t.repeat.set(window / aspect, 1);
  } else {
    t.repeat.set(1, aspect / window);
  }
  t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2);
  t.needsUpdate = true;
  return t;
};

/** Everything made for one build, so a rebuild can let it all go. */
class Parts {
  readonly geometries: BufferGeometry[] = [];
  readonly materials: Material[] = [];
  readonly textures: Texture[] = [];

  mesh(geometry: BufferGeometry, material: Material, z = 0) {
    this.geometries.push(geometry);
    if (!this.materials.includes(material)) {
      this.materials.push(material);
    }
    const mesh = new Mesh(geometry, material);
    mesh.position.z = z;
    mesh.castShadow = true;
    return mesh;
  }

  body(finish: MockupFinish) {
    const f = BODY[finish];
    const m = new MeshPhysicalMaterial({
      clearcoat: f.metalness > 0 ? 0.3 : 0.6,
      clearcoatRoughness: 0.3,
      color: new Color(f.color),
      metalness: f.metalness,
      roughness: f.roughness,
    });
    this.materials.push(m);
    return m;
  }

  glass() {
    const m = new MeshPhysicalMaterial({
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      color: new Color("#060607"),
      metalness: 0,
      roughness: 0.12,
    });
    this.materials.push(m);
    return m;
  }

  /** A screen: the picture as the file has it, untouched by the lights. */
  screen(picture: Texture, aspect: number, window: number) {
    const map = coverFit(picture, aspect, window);
    this.textures.push(map);
    const m = new MeshBasicMaterial({ map, toneMapped: false });
    this.materials.push(m);
    return m;
  }

  /** The picture printed on paper: lit, matte or glossy. */
  print(picture: Texture, aspect: number, window: number, gloss: number) {
    const map = coverFit(picture, aspect, window);
    this.textures.push(map);
    // Reflections kept low, and no tone mapping: the stage's tone curve
    // pulls a lit print's strong colors toward white, red to pink.
    const m = new MeshStandardMaterial({
      envMapIntensity: 0.3 + gloss * 0.4,
      map,
      metalness: 0,
      roughness: 1 - gloss * 0.75,
      toneMapped: false,
    });
    this.materials.push(m);
    return m;
  }

  paper() {
    const m = new MeshStandardMaterial({
      color: "#f4f2ed",
      envMapIntensity: 0.3,
      roughness: 0.9,
      toneMapped: false,
    });
    this.materials.push(m);
    return m;
  }

  dispose() {
    for (const g of this.geometries) {
      g.dispose();
    }
    for (const m of this.materials) {
      m.dispose();
    }
    for (const t of this.textures) {
      t.dispose();
    }
  }
}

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

/** The picture's own shape, its longer side `long`. */
const sheet = (aspect: number, long: number) =>
  aspect >= 1 ? { h: long / aspect, w: long } : { h: long, w: long * aspect };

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
  card,
  framed,
  laptop,
  monitor,
  phone: (parts, b) => handheld(parts, b, true),
  poster,
  tablet: (parts, b) => handheld(parts, b, false),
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
