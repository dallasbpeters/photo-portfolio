import {
  ACESFilmicToneMapping,
  AmbientLight,
  type BufferGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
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
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { Wireframe } from "three/examples/jsm/lines/Wireframe.js";
import { WireframeGeometry2 } from "three/examples/jsm/lines/WireframeGeometry2.js";
import type { Svg3dSettings } from "./settings";
import { SHAPE_SIZE, svgSolid, svgWireSolid } from "./svgGeometry";

/**
 * The 3D SVG Studio's stage: one solid in a lit room, a camera on it.
 *
 * One renderer drives both the live preview and the export. An export
 * resizes the drawing buffer to the picture's size, draws once, reads the
 * PNG and puts the preview's size back, so what is added is exactly what
 * was on screen, at full resolution.
 */

const FOV = 30;
/** Faces meeting at more than this, in degrees, draw a crease as an edge. */
const EDGE_ANGLE = 20;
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
  /**
   * The solid's mesh as lines, in world units so they keep their weight at
   * any picture size (a 1px WebGL line all but vanishes in a big export).
   */
  private readonly wireMaterial = new LineMaterial({ worldUnits: true });
  private readonly wire = new Wireframe(undefined, this.wireMaterial);
  private readonly pivot = new Group();
  private readonly scene = new Scene();
  private backdrop: Texture | null = null;
  private backdropUrl = "";
  private readonly bgColor = new Color();
  private built = "";
  private full: BufferGeometry | null = null;
  private simple: BufferGeometry | null = null;
  private simpleBuilt = "";
  private wireBuilt = "";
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
    this.pivot.add(this.mesh, this.wire);
    this.scene.add(this.ambient, this.key, this.pivot);
  }

  /**
   * The solid, and the lines. Each piece is built again only when what it
   * is made from changed. The lines' mesh is a simpler copy of the solid
   * (svgWireSolid); shown together, the solid takes that copy too, so the
   * lines lie on its faces instead of inside its bevel.
   */
  setShape(
    svg: string,
    depth: number,
    bevel: number,
    wireStyle: Svg3dSettings["wireStyle"] = "mesh",
    wireframe: Svg3dSettings["wireframe"] = "off"
  ) {
    const fullKey = `${depth}|${bevel}|${svg}`;
    if (fullKey !== this.built) {
      this.full?.dispose();
      this.full = svgSolid(svg, { bevel, depth });
      this.built = fullKey;
    }
    const lines = wireframe !== "off";
    const simpleKey = `${depth}|${svg}`;
    if (lines && simpleKey !== this.simpleBuilt) {
      this.simple?.dispose();
      this.simple = svgWireSolid(svg, depth);
      this.simpleBuilt = simpleKey;
    }
    const onSimple = wireframe === "both" && wireStyle === "mesh";
    const solid = (onSimple ? this.simple : this.full) ?? this.full;
    if (solid && this.mesh.geometry !== solid) {
      this.mesh.geometry = solid;
    }
    // Pushed back a hair under lines drawn on its own faces.
    this.material.polygonOffset = lines;
    this.material.polygonOffsetFactor = 1;
    this.material.polygonOffsetUnits = 1;
    const wireKey = `${wireStyle}|${onSimple}|${fullKey}|${simpleKey}`;
    if (!lines || wireKey === this.wireBuilt) {
      return;
    }
    this.wire.geometry.dispose();
    if (wireStyle === "edges" && solid) {
      const edges = new EdgesGeometry(solid, EDGE_ANGLE);
      this.wire.geometry = new LineSegmentsGeometry().fromEdgesGeometry(edges);
      edges.dispose();
    } else if (this.simple) {
      this.wire.geometry = new WireframeGeometry2(this.simple);
    }
    this.wireBuilt = wireKey;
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
    this.mesh.visible = s.wireframe !== "wire";
    this.wire.visible = s.wireframe !== "off";
    this.wireMaterial.color.set(s.wireColor);
    this.wireMaterial.linewidth = (s.wireWidth * SHAPE_SIZE) / 1000;
    this.ambient.intensity = s.ambient;
    this.key.intensity = s.directional;
    this.bgColor.set(s.bgColor);
    this.mode = s.background;
    // A shader behind is drawn under the stage, so the stage is clear there.
    this.scene.background =
      s.background === "transparent" || s.background === "shader"
        ? null
        : this.bgColor;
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
    this.wireMaterial.resolution.set(width, height);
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
    this.wireMaterial.resolution.set(width, height);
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

  /**
   * The solid as a GLB file: its shape and its material (metal, glass,
   * clearcoat, iridescence travel as glTF extensions), upright, without the
   * room, the lights or the lines, which a 3D app brings its own of.
   */
  async glb(): Promise<Blob> {
    const { GLTFExporter } = await import(
      "three/examples/jsm/exporters/GLTFExporter.js"
    );
    const solid = new Mesh(this.full ?? this.mesh.geometry, this.material);
    solid.name = "SVG solid";
    const out = await new GLTFExporter().parseAsync(solid, { binary: true });
    if (!(out instanceof ArrayBuffer)) {
      throw new Error("The GLB could not be made.");
    }
    return new Blob([out], { type: "model/gltf-binary" });
  }

  dispose() {
    this.full?.dispose();
    this.simple?.dispose();
    this.material.dispose();
    this.wire.geometry.dispose();
    this.wireMaterial.dispose();
    this.backdrop?.dispose();
    this.env.dispose();
    this.renderer.dispose();
  }
}
