import {
  AmbientLight,
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Group,
  type Material,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  VSMShadowMap,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  dressDeviceModel,
  hasModelFile,
  loadDeviceModel,
} from "./deviceModels";
import { buildMockup, type MockupObject } from "./mockupModels";
import {
  calibrateColors,
  MOCKUP_SIZE,
  type MockupBuild,
  trueColor,
} from "./mockupParts";
import { surfaceNormal, surfaceTexture } from "./mockupSurfaces";
import {
  type MockupFinish,
  type MockupKind,
  type MockupSettings,
  type MockupSurface,
  takesColor,
} from "./settings";

/**
 * The Mockup Studio's stage: one object, a surface behind it that takes its
 * shadow, a key light that can be swung round, and a camera on it.
 *
 * The surface is a wall facing the camera, not a floor: the object turns,
 * the camera does not, so "lying on a desk" and "standing off a wall" are
 * the same picture, and the shadow always falls where it can be seen. The
 * surface draws only the shadow; the background behind it is the color,
 * gradient or picture chosen, or nothing at all.
 *
 * One renderer drives the preview and the export, as in the 3D SVG Studio:
 * an export draws once at the picture's size and puts the preview back.
 */

/** Distance at zoom 1 that fits MOCKUP_SIZE, with some margin, per unit tan. */
const FIT = MOCKUP_SIZE * 0.66;
const LIGHT_DISTANCE = 6;
/** How far the shadow camera reaches around the object. */
const SHADOW_REACH = 4;
const SOFT_RADIUS = 14;
const HARD_RADIUS = 1.5;
/** How many tiles of a surface cross the 60-unit wall: one per 6 units. */
const SURFACE_REPEAT = 10;
/** A dark photographic studio, for devices to reflect (public/mockups/env). */
const STUDIO_HDRI = "/mockups/env/dark-studio.exr";

/** A grey placeholder, so the stage is never empty before a picture arrives. */
const placeholder = (): Texture => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, "#c8ccd4");
    g.addColorStop(1, "#7d8594");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
};

const gradientTexture = (top: string, foot: string): Texture => {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(1, foot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
};

const loadTexture = (url: string): Promise<Texture> =>
  new Promise((resolve, reject) => {
    const loader = new TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = 8;
        resolve(t);
      },
      undefined,
      () => reject(new Error("That picture couldn't be loaded."))
    );
  });

export class MockupStage {
  readonly renderer: WebGLRenderer;
  private readonly ambient = new AmbientLight(0xff_ff_ff, 1);
  private readonly camera = new PerspectiveCamera(28, 1, 0.05, 200);
  private readonly env: Texture;
  /** The dark studio, loaded the first time it is asked for. */
  private studio: Texture | "loading" | null = null;
  private readonly key = new DirectionalLight(0xff_ff_ff, 1);
  private readonly pivot = new Group();
  private readonly scene = new Scene();
  private readonly wallMaterial = new ShadowMaterial({ opacity: 0.3 });
  /** The surface, when there is one: lit, so it takes the shadow as a table would. */
  private readonly surfaceMaterial = trueColor(
    new MeshStandardMaterial({
      envMapIntensity: 0.08,
      roughness: 0.8,
      toneMapped: false,
    })
  );
  private readonly wall = new Mesh<PlaneGeometry, Material>(
    new PlaneGeometry(60, 60),
    this.wallMaterial
  );
  private readonly box = new Box3();
  private readonly bgColor = new Color();
  private object: MockupObject | null = null;
  private built = "";
  /** Each device's GLB model: loading, loaded, or null for none. */
  private readonly models = new Map<string, Group | null | "loading">();
  private picture: Texture = placeholder();
  private pictureUrl = "";
  private pictureId = 0;
  /** The picture's shape, width over height. */
  aspect = 1;
  private gradient: Texture | null = null;
  private gradientKey = "";
  private backdrop: Texture | null = null;
  private backdropUrl = "";
  private background: MockupSettings["background"] = "color";
  /** Extra turn from dragging, in radians, on top of the settings. */
  spinY = 0;
  tiltX = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      canvas,
      preserveDrawingBuffer: true,
    });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = VSMShadowMap;
    const pmrem = new PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.env;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.blurSamples = 16;
    this.key.shadow.bias = -0.0004;
    const cam = this.key.shadow.camera;
    cam.left = -SHADOW_REACH;
    cam.right = SHADOW_REACH;
    cam.top = SHADOW_REACH;
    cam.bottom = -SHADOW_REACH;
    cam.near = 0.5;
    cam.far = 30;
    this.wall.receiveShadow = true;
    this.scene.add(this.ambient, this.key, this.key.target, this.pivot);
    this.scene.add(this.wall);
  }

  /**
   * The picture on the object: a URL loaded in the background, or none for
   * the placeholder. Resolves once it is on, with its shape.
   */
  async setPicture(url: string | null): Promise<number> {
    const next = url ?? "";
    if (next === this.pictureUrl) {
      return this.aspect;
    }
    this.pictureUrl = next;
    const texture = next ? await loadTexture(next) : placeholder();
    if (this.pictureUrl !== next) {
      texture.dispose();
      return this.aspect;
    }
    this.picture.dispose();
    this.picture = texture;
    this.pictureId += 1;
    const img = texture.image as { height: number; width: number };
    this.aspect = img.width / Math.max(1, img.height) || 1;
    this.built = "";
    return this.aspect;
  }

  /** The picture behind, loaded in the background; the color shows till then. */
  setBackdrop(url: string | null) {
    const next = url ?? "";
    if (next === this.backdropUrl) {
      return;
    }
    this.backdropUrl = next;
    this.backdrop?.dispose();
    this.backdrop = null;
    if (!next) {
      return;
    }
    loadTexture(next)
      .then((t) => {
        if (this.backdropUrl === next) {
          this.backdrop = t;
        } else {
          t.dispose();
        }
      })
      .catch(() => undefined);
  }

  /**
   * What the devices reflect. Prints keep the room as their own map either
   * way (calibrateColors), so their colors stay true in the studio too.
   */
  private reflectionsFor(choice: MockupSettings["reflections"]): Texture {
    if (choice !== "studio") {
      return this.env;
    }
    if (this.studio === null) {
      this.studio = "loading";
      import("three/examples/jsm/loaders/EXRLoader.js")
        .then(({ EXRLoader }) => new EXRLoader().loadAsync(STUDIO_HDRI))
        .then((hdr) => {
          hdr.mapping = EquirectangularReflectionMapping;
          const pmrem = new PMREMGenerator(this.renderer);
          this.studio = pmrem.fromEquirectangular(hdr).texture;
          pmrem.dispose();
          hdr.dispose();
          this.built = "";
        })
        .catch(() => {
          this.studio = this.env;
        });
    }
    return this.studio === "loading" ? this.env : this.studio;
  }

  /** The device's model file, once loaded; asked for the first time it is wanted. */
  private modelFor(kind: MockupKind, finish: MockupFinish): Group | null {
    if (!hasModelFile(kind)) {
      return null;
    }
    const key = `${kind}-${finish}`;
    const state = this.models.get(key);
    if (state === undefined) {
      this.models.set(key, "loading");
      loadDeviceModel(kind, finish).then((model) => {
        this.models.set(key, model);
        if (model) {
          this.built = "";
        }
      });
      return null;
    }
    return state === "loading" ? null : state;
  }

  private rebuild(s: MockupSettings) {
    const model = this.modelFor(s.kind, s.finish);
    const key = [
      s.kind,
      s.finish,
      this.aspect.toFixed(4),
      s.gloss.toFixed(2),
      s.lid.toFixed(1),
      takesColor(s.kind) ? s.color : "",
      this.pictureId,
      model ? "model" : "shapes",
    ].join("|");
    if (key === this.built) {
      return;
    }
    if (this.object) {
      this.pivot.remove(this.object.group);
      this.object.dispose();
    }
    const build: MockupBuild = {
      aspect: this.aspect,
      color: s.color,
      finish: s.finish,
      gloss: s.gloss,
      kind: s.kind,
      lid: s.lid,
      picture: this.picture,
    };
    this.object =
      (model && dressDeviceModel(model, build)) ?? buildMockup(build);
    this.pivot.add(this.object.group);
    this.built = key;
  }

  apply(s: MockupSettings) {
    this.rebuild(s);
    this.pivot.rotation.set(
      MathUtils.degToRad(s.rotX) + this.tiltX,
      MathUtils.degToRad(s.rotY) + this.spinY,
      MathUtils.degToRad(s.rotZ)
    );
    this.pivot.updateMatrixWorld(true);
    // The surface stands just behind the object as it is turned now.
    this.box.setFromObject(this.pivot);
    this.wall.position.z = this.box.min.z - s.lift;
    const surface = s.surface !== "none";
    this.wall.visible = surface || s.shadow !== "none";
    this.key.castShadow = s.shadow !== "none";
    this.wallMaterial.opacity = s.shadowStrength;
    if (surface) {
      const map = surfaceTexture(
        s.surface as Exclude<MockupSurface, "none">,
        s.bgColor
      );
      if (this.surfaceMaterial.map !== map) {
        map.repeat.set(SURFACE_REPEAT, SURFACE_REPEAT);
        this.surfaceMaterial.map = map;
        const normal = surfaceNormal(s.surface);
        normal?.repeat.set(SURFACE_REPEAT, SURFACE_REPEAT);
        this.surfaceMaterial.normalMap = normal;
        this.surfaceMaterial.roughness = s.surface === "marble" ? 0.25 : 0.85;
        this.surfaceMaterial.needsUpdate = true;
      }
      this.wall.material = this.surfaceMaterial;
    } else {
      this.wall.material = this.wallMaterial;
    }
    this.key.shadow.radius = s.shadow === "hard" ? HARD_RADIUS : SOFT_RADIUS;

    const a = MathUtils.degToRad(s.lightAngle);
    this.key.position.set(
      Math.sin(a) * LIGHT_DISTANCE,
      Math.cos(a) * LIGHT_DISTANCE,
      LIGHT_DISTANCE
    );
    this.scene.environment = this.reflectionsFor(s.reflections);
    this.key.intensity = s.key;
    this.ambient.intensity = s.ambient;
    calibrateColors(this.pivot, s, this.env);
    calibrateColors(this.wall, s, this.env);

    this.background = s.background;
    if (s.background === "color") {
      this.bgColor.set(s.bgColor);
      this.scene.background = this.bgColor;
    } else if (s.background === "gradient") {
      const gk = `${s.bgColor}|${s.bgColor2}`;
      if (gk !== this.gradientKey) {
        this.gradient?.dispose();
        this.gradient = gradientTexture(s.bgColor, s.bgColor2);
        this.gradientKey = gk;
      }
      this.scene.background = this.gradient;
    } else if (s.background === "picture") {
      this.bgColor.set(s.bgColor);
      this.scene.background = this.bgColor;
    } else {
      this.scene.background = null;
    }

    this.camera.fov = s.fov;
    this.fitCamera(s.zoom);
  }

  private zoom = 1;

  private fitCamera(zoom = this.zoom) {
    this.zoom = zoom;
    const tan = Math.tan(MathUtils.degToRad(this.camera.fov / 2));
    const narrow = Math.min(1, this.camera.aspect);
    this.camera.position.set(0, 0, FIT / (tan * narrow) / Math.max(0.1, zoom));
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  /** Sizes the drawing buffer to the preview, in CSS pixels. */
  resize(width: number, height: number) {
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.fitCamera();
  }

  /** The picture behind, cut to cover the view, never stretched. */
  private fitBackdrop() {
    const t = this.backdrop;
    if (this.background !== "picture" || !t) {
      return;
    }
    const img = t.image as { height: number; width: number };
    const picture = img.width / Math.max(1, img.height);
    const view = this.camera.aspect;
    if (view > picture) {
      t.repeat.set(1, picture / view);
    } else {
      t.repeat.set(view / picture, 1);
    }
    t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2);
    this.scene.background = t;
  }

  render() {
    this.fitBackdrop();
    this.renderer.render(this.scene, this.camera);
  }

  /** The stage drawn at `width` × `height` pixels, as a PNG. */
  async snapshot(width: number, height: number): Promise<Blob> {
    const canvas = this.renderer.domElement;
    const was = { h: canvas.clientHeight, w: canvas.clientWidth };
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.fitCamera();
    this.render();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    this.renderer.setPixelRatio(ratio);
    this.resize(was.w || width, was.h || height);
    this.render();
    if (!blob) {
      throw new Error("The mockup could not be drawn.");
    }
    return blob;
  }

  dispose() {
    this.object?.dispose();
    this.picture.dispose();
    this.gradient?.dispose();
    this.backdrop?.dispose();
    this.wall.geometry.dispose();
    this.wallMaterial.dispose();
    this.surfaceMaterial.dispose();
    this.env.dispose();
    if (this.studio instanceof Texture) {
      this.studio.dispose();
    }
    this.renderer.dispose();
  }
}
