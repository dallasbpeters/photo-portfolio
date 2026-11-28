import {
  ACESFilmicToneMapping,
  AmbientLight,
  type BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Svg3dSettings } from "./settings";
import { SHAPE_SIZE, svgSolid } from "./svgGeometry";

/**
 * The 3D SVG Studio's stage: one solid in a lit room, a camera on it.
 *
 * One renderer drives both the live preview and the export. An export
 * resizes the drawing buffer to the picture's size, draws once, reads the
 * PNG and puts the preview's size back, so what is added is exactly what
 * was on screen, at full resolution.
 */

const FOV = 30;
/** The camera's distance that fits the shape at zoom 1, with some margin. */
const FIT_DISTANCE =
  (SHAPE_SIZE * 0.62) / Math.tan(MathUtils.degToRad(FOV / 2));

export class Svg3dStage {
  readonly renderer: WebGLRenderer;
  private readonly ambient = new AmbientLight(0xff_ff_ff, 1);
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 100);
  private readonly env: Texture;
  private readonly key = new DirectionalLight(0xff_ff_ff, 1);
  private readonly material = new MeshPhysicalMaterial();
  private readonly mesh: Mesh;
  private readonly pivot = new Group();
  private readonly scene = new Scene();
  private backdrop: Texture | null = null;
  private backdropUrl = "";
  private readonly bgColor = new Color();
  private built = "";
  private mode: Svg3dSettings["background"] = "color";
  /** Extra turn from dragging and spinning, in radians, on top of rotY. */
  spinY = 0;
  tiltX = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      canvas,
      preserveDrawingBuffer: true,
    });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    const pmrem = new PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.env;
    this.key.position.set(3, 4, 5);
    this.mesh = new Mesh(undefined, this.material);
    this.pivot.add(this.mesh);
    this.scene.add(this.ambient, this.key, this.pivot);
  }

  /** Builds the solid again, only when the SVG, depth or bevel changed. */
  setShape(svg: string, depth: number, bevel: number) {
    const key = `${depth}|${bevel}|${svg}`;
    if (key === this.built) {
      return;
    }
    const next: BufferGeometry = svgSolid(svg, { bevel, depth });
    this.mesh.geometry.dispose();
    this.mesh.geometry = next;
    this.built = key;
  }

  /**
   * The picture behind the solid, or none. Loads in the background; the
   * stage shows the color until it arrives.
   */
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
    new TextureLoader().load(next, (texture) => {
      if (this.backdropUrl !== next) {
        texture.dispose();
        return;
      }
      texture.colorSpace = SRGBColorSpace;
      this.backdrop = texture;
    });
  }

  apply(s: Svg3dSettings) {
    const m = this.material;
    m.color.set(s.color);
    m.metalness = s.metalness;
    m.roughness = s.roughness;
    m.transmission = s.transmission;
    m.ior = s.ior;
    m.thickness = s.thickness;
    m.dispersion = s.dispersion;
    m.iridescence = s.iridescence;
    m.iridescenceIOR = 1.6;
    m.clearcoat = s.clearcoat;
    m.clearcoatRoughness = s.clearcoatRoughness;
    m.envMapIntensity = s.envIntensity;
    this.ambient.intensity = s.ambient;
    this.key.intensity = s.directional;
    this.bgColor.set(s.bgColor);
    this.mode = s.background;
    this.scene.background =
      s.background === "transparent" ? null : this.bgColor;
    this.pivot.rotation.set(
      MathUtils.degToRad(s.rotX) + this.tiltX,
      MathUtils.degToRad(s.rotY) + this.spinY,
      MathUtils.degToRad(s.rotZ)
    );
    this.camera.position.set(0, 0, FIT_DISTANCE / Math.max(0.1, s.zoom));
    this.camera.lookAt(0, 0, 0);
  }

  /** Sizes the drawing buffer to the preview, in CSS pixels. */
  resize(width: number, height: number) {
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /**
   * The backdrop fitted to cover the view, as a photo fills a frame: cut at
   * its sides or its top and foot, never stretched. Glass refracts it,
   * because the transmission pass draws the background too.
   */
  private fitBackdrop() {
    const t = this.backdrop;
    if (this.mode !== "picture" || !t) {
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
    this.camera.updateProjectionMatrix();
    this.render();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    this.renderer.setPixelRatio(ratio);
    this.resize(was.w || width, was.h || height);
    this.render();
    if (!blob) {
      throw new Error("The picture could not be drawn.");
    }
    return blob;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.backdrop?.dispose();
    this.env.dispose();
    this.renderer.dispose();
  }
}
