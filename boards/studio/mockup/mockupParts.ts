import {
  type BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  type Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  type Path,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Texture,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import type { MockupFinish, MockupKind } from "./settings";

/**
 * What every mockup object is built from: the shapes, the materials, and the
 * record of what was made so a rebuild can let it go.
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
  /** The object's own color, for merch, signs and stationery. */
  color: string;
  finish: MockupFinish;
  /** Paper sheen, 0 matte .. 1 gloss. */
  gloss: number;
  kind: MockupKind;
  /** A laptop's lid, in degrees open from shut. */
  lid: number;
  picture: Texture;
}

/** Traces a rounded rectangle, centred on the origin, into `into`. */
export const traceRoundRect = (into: Path, w: number, h: number, r: number) => {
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
export const roundRect = (w: number, h: number, r: number): Shape => {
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
export const slab = (
  w: number,
  h: number,
  d: number,
  r: number,
  bevel = 0.008
) => {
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

/**
 * How much light a matte surface facing the camera gets from the room's
 * reflections, per unit of envMapIntensity. Measured in the browser: a mid
 * grey print under the room environment alone, at full strength, comes out
 * 1.6 times its own value.
 */
const ENV_DIFFUSE = 1.6;
/** The key light always comes from 45 degrees off the camera's axis. */
const KEY_FACING = Math.SQRT1_2;

/**
 * Marks a surface whose color must come out as given: a print, a brand
 * color. The stage scales it so that, facing the camera under the light it
 * is given, it shows its own color, not the lit-up version of it. Without
 * this a mid grey printed on a poster came out a pale grey, and a brand's
 * beige came out white.
 */
export const trueColor = <M extends MeshStandardMaterial>(m: M): M => {
  m.userData.trueColor = m.color.clone();
  return m;
};

/**
 * Scales every true-color surface under `root` for this ambient and key.
 * Each is given the room's environment as its own map: three ignores a
 * material's envMapIntensity when the light comes from scene.environment,
 * so without this the gain could not be known.
 */
export const calibrateColors = (
  root: Object3D,
  light: { ambient: number; key: number },
  env: Texture | null
) => {
  const direct = (light.ambient + light.key * KEY_FACING) / Math.PI;
  root.traverse((node) => {
    if (!(node instanceof Mesh)) {
      return;
    }
    const list = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of list) {
      const base = m.userData.trueColor;
      if (base instanceof Color && m instanceof MeshStandardMaterial) {
        if (m.envMap !== env) {
          m.envMap = env;
          m.needsUpdate = true;
        }
        const gain = (env ? ENV_DIFFUSE * m.envMapIntensity : 0) + direct;
        m.color.copy(base).multiplyScalar(1 / Math.max(0.05, gain));
      }
    }
  });
};

/** Everything made for one build, so a rebuild can let it all go. */
export class Parts {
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
      envMapIntensity: 0.1 + gloss * 0.3,
      map,
      metalness: 0,
      roughness: 1 - gloss * 0.75,
      toneMapped: false,
    });
    this.materials.push(trueColor(m));
    return m;
  }

  /**
   * A surface in the object's own color: glaze, plastic, cloth, painted
   * board. Untouched by the tone curve, like print, so a brand color stays
   * the brand color.
   */
  colored(
    color: string,
    o: {
      bump?: Texture;
      clearcoat?: number;
      roughness: number;
      transmission?: number;
    }
  ) {
    const m = new MeshPhysicalMaterial({
      bumpMap: o.bump ?? null,
      bumpScale: o.bump ? 0.6 : 1,
      clearcoat: o.clearcoat ?? 0,
      clearcoatRoughness: 0.2,
      color: new Color(color),
      envMapIntensity: 0.15,
      ior: 1.46,
      metalness: 0,
      roughness: o.roughness,
      side: DoubleSide,
      thickness: o.transmission ? 1.2 : 0,
      toneMapped: false,
      transmission: o.transmission ?? 0,
    });
    this.materials.push(trueColor(m));
    return m;
  }

  /**
   * The picture printed onto a surface whose shape is `window`, fitted inside
   * it with a margin and never cut, the rest left clear so the surface shows.
   * A logo on a mug is the logo, not a crop of it.
   */
  decal(
    picture: Texture,
    aspect: number,
    window: number,
    o: { bleed?: boolean; bump?: Texture; margin?: number; roughness?: number }
  ) {
    const map = artwork(picture, aspect, window, o.margin ?? 0.1, o.bleed);
    this.textures.push(map);
    const m = new MeshStandardMaterial({
      bumpMap: o.bump ?? null,
      bumpScale: 0.6,
      depthWrite: false,
      envMapIntensity: 0.15,
      map,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      roughness: o.roughness ?? 0.6,
      side: DoubleSide,
      toneMapped: false,
      transparent: true,
    });
    this.materials.push(trueColor(m));
    return m;
  }

  /** A picture drawn here, for a surface that is more than the picture. */
  drawn(canvas: HTMLCanvasElement, gloss: number) {
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    this.textures.push(map);
    const m = new MeshStandardMaterial({
      envMapIntensity: 0.1 + gloss * 0.3,
      map,
      metalness: 0,
      roughness: 1 - gloss * 0.75,
      toneMapped: false,
    });
    this.materials.push(trueColor(m));
    return m;
  }

  /** A fine weave, for cloth to catch the light on. Made once per build. */
  weave() {
    const t = weaveTexture();
    this.textures.push(t);
    return t;
  }

  plain(color: string, roughness = 0.6, metalness = 0) {
    const m = new MeshStandardMaterial({
      color: new Color(color),
      metalness,
      roughness,
    });
    this.materials.push(m);
    return m;
  }

  paper() {
    const m = new MeshStandardMaterial({
      color: "#f4f2ed",
      envMapIntensity: 0.1,
      roughness: 0.9,
      toneMapped: false,
    });
    this.materials.push(trueColor(m));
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

/** The picture's own shape, its longer side `long`. */
export const sheet = (aspect: number, long: number) =>
  aspect >= 1 ? { h: long / aspect, w: long } : { h: long, w: long * aspect };

/** Longest side of a drawn print, in pixels: sharp at export size. */
const ART_SIZE = 2048;

/**
 * The picture contained in a clear canvas of shape `window`, inset by
 * `margin` of the shorter side. With `bleed`, a picture already near the
 * window's shape fills it edge to edge, as a billboard's artwork does.
 */
export const artwork = (
  picture: Texture,
  aspect: number,
  window: number,
  margin: number,
  bleed = false
): Texture => {
  const canvas = document.createElement("canvas");
  canvas.width = window >= 1 ? ART_SIZE : Math.round(ART_SIZE * window);
  canvas.height = window >= 1 ? Math.round(ART_SIZE / window) : ART_SIZE;
  const ctx = canvas.getContext("2d");
  const image = picture.image as CanvasImageSource | undefined;
  if (ctx && image) {
    // Within about a quarter of the window's shape: a business card designed
    // at 3.5 by 2 or at 85 by 55 both count as the card.
    const near = Math.abs(Math.log(aspect / window)) < 0.25;
    const inset =
      bleed && near ? 0 : margin * Math.min(canvas.width, canvas.height);
    const roomW = canvas.width - inset * 2;
    const roomH = canvas.height - inset * 2;
    // Bled to the edge it covers the window, trimming the little that is
    // over; otherwise it is contained, never cut.
    const k =
      bleed && near
        ? Math.max(roomW / aspect, roomH)
        : Math.min(roomW / aspect, roomH);
    const w = k * aspect;
    const h = k;
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** A small tile of crossing threads, repeated over cloth as a bump map. */
const weaveTexture = (): Texture => {
  const n = 64;
  const canvas = document.createElement("canvas");
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i += 4) {
      ctx.fillStyle = i % 8 === 0 ? "#9a9a9a" : "#6a6a6a";
      ctx.fillRect(0, i, n, 2);
      ctx.fillStyle = i % 8 === 0 ? "#707070" : "#929292";
      ctx.fillRect(i, 0, 2, n);
    }
  }
  const t = new CanvasTexture(canvas);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(24, 24);
  return t;
};

export type Builder = (parts: Parts, b: MockupBuild) => Group;

/** A turned profile: points as [radius, height], bottom to top. */
export const lathe = (points: [number, number][], segments = 96) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    segments
  );

/**
 * A band of a cylinder facing the camera, `arc` radians round, for a print
 * that wraps. Its texture runs left to right as the camera sees it.
 */
export const band = (radius: number, height: number, arc: number) =>
  new CylinderGeometry(radius, radius, height, 64, 1, true, -arc / 2, arc);

export const at = (mesh: Mesh, x: number, y: number, z = mesh.position.z) => {
  mesh.position.set(x, y, z);
  return mesh;
};

/** A curve through points, as a round rod `r` thick. */
export const rod = (points: [number, number, number][], r: number) =>
  new TubeGeometry(
    new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z))),
    48,
    r,
    12,
    false
  );
