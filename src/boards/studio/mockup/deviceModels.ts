import {
  Box3,
  CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from "three";
import { fitToSize, type MockupObject } from "./mockupModels";
import { BODY, coverFit, type MockupBuild, trueColor } from "./mockupParts";
import { kindInfo, type MockupFinish, type MockupKind } from "./settings";

/**
 * Real device models, from GLB files the owner puts in public/mockups/devices
 * (see the README there): phone.glb, tablet.glb, laptop.glb, monitor.glb,
 * or one per finish, as phone-gold.glb, which wins over the plain one. A
 * device without a file is drawn from shapes (mockupModels.ts) instead.
 *
 * The picture goes on the mesh named for the screen: any mesh, or its
 * material, whose name has "screen" or "display" in it. Materials whose name
 * has "body", "frame", "case", "housing", "chassis" or "shell" in it take the
 * Finish color. A node named "lid" turns about its own x axis with the Lid
 * setting, standing upright at 90. The model faces +z, as glTF has it.
 *
 * A round object that is printed on, a mug or a bottle, has its printed
 * surface as a mesh named "print" whose UVs wrap once round it, the front
 * at u = 0.5, with `wrap.aspect` (the round's length over its height) in the
 * mesh's extras. It takes the Color setting with the picture on its front.
 */

export const DEVICE_MODEL_DIR = "/mockups/devices";

const SCREEN = /screen|display/i;
const PRINT = "print";

/** Kinds that are loaded from a file when there is one: devices and printed rounds. */
export const hasModelFile = (kind: MockupKind): boolean =>
  kindInfo(kind).group === "Devices" ||
  kind === "mugDiner" ||
  kind === "bottleSport";

/**
 * The color of a printed round with the picture on its front, as wide as a
 * third of the way round and two thirds of its height at most: as much as
 * one look at it takes in.
 */
const wrapTexture = (b: MockupBuild, wrap: number): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = Math.max(64, Math.round(2048 / wrap));
  const ctx = canvas.getContext("2d");
  const image = b.picture.image as CanvasImageSource | undefined;
  if (ctx) {
    ctx.fillStyle = b.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (image) {
      const roomW = canvas.width * 0.3;
      const roomH = canvas.height * 0.62;
      const k = Math.min(roomW / b.aspect, roomH);
      const w = k * b.aspect;
      ctx.drawImage(
        image,
        (canvas.width - w) / 2,
        (canvas.height - k) / 2,
        w,
        k
      );
    }
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  // glTF texture coordinates run top-down.
  t.flipY = false;
  return t;
};
const BODY_PART = /body|frame|case|housing|chassis|shell/i;

/** Each file loaded once a session; null when there is none, or it can't be read. */
const loaded = new Map<string, Promise<Group | null>>();

const loadFile = (url: string): Promise<Group | null> => {
  const already = loaded.get(url);
  if (already) {
    return already;
  }
  const loading = (async () => {
    try {
      // A missing file comes back as the app's index page on the dev
      // server, not a 404: ask first, so no HTML is parsed as a model.
      const head = await fetch(url, { method: "HEAD" });
      const type = head.headers.get("content-type") ?? "";
      if (!head.ok || type.includes("text/html")) {
        return null;
      }
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/libs/meshopt_decoder.module.js"),
      ]);
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return (await loader.loadAsync(url)).scene;
    } catch {
      return null;
    }
  })();
  loaded.set(url, loading);
  return loading;
};

/** The device's model in this finish, else its plain model, else null. */
export const loadDeviceModel = async (
  kind: MockupKind,
  finish?: MockupFinish
): Promise<Group | null> =>
  (finish
    ? await loadFile(`${DEVICE_MODEL_DIR}/${kind}-${finish}.glb`)
    : null) ?? (await loadFile(`${DEVICE_MODEL_DIR}/${kind}.glb`));

const isScreen = (mesh: Mesh): boolean => {
  const materials = Array.isArray(mesh.material)
    ? mesh.material
    : [mesh.material];
  return SCREEN.test(mesh.name) || materials.some((m) => SCREEN.test(m.name));
};

/** A printed round's mesh: named "print", or with a material of that name. */
const isPrint = (mesh: Mesh): boolean =>
  mesh.name.startsWith(PRINT) ||
  (!Array.isArray(mesh.material) && mesh.material.name === PRINT);

/** The round's length over its height, from the file; a mug's, if not given. */
const wrapOf = (mesh: Mesh): number => {
  let at: Object3D | null = mesh;
  while (at) {
    const aspect = (at.userData as { wrap?: { aspect?: unknown } }).wrap
      ?.aspect;
    if (typeof aspect === "number" && aspect > 0) {
      return aspect;
    }
    at = at.parent;
  }
  return 2.6;
};

/**
 * A copy of the model with the picture on its screen and the finish on its
 * body, fitted to the stage. Null when the model has no screen to put the
 * picture on.
 */
export const dressDeviceModel = (
  model: Group,
  b: MockupBuild
): MockupObject | null => {
  const scene = model.clone(true);
  const made: Material[] = [];
  const textures: Texture[] = [];
  const finish = BODY[b.finish];
  scene.updateMatrixWorld(true);
  const screenMeshes: Mesh[] = [];
  scene.traverse((node) => {
    if (node instanceof Mesh && isScreen(node)) {
      screenMeshes.push(node);
    }
  });
  const printMeshes: Mesh[] = [];
  scene.traverse((node) => {
    if (node instanceof Mesh && isPrint(node)) {
      printMeshes.push(node);
    }
  });
  if (screenMeshes.length === 0 && printMeshes.length === 0) {
    return null;
  }
  // The screen's own shape, from the model: the picture is fitted to it.
  const glass = new Box3();
  for (const m of screenMeshes) {
    glass.expandByObject(m);
  }
  const span = glass.getSize(new Vector3());
  const window = span.x / Math.max(span.y, 1e-6);
  const lid = scene.getObjectByName("lid");
  if (lid) {
    lid.rotation.x -= MathUtils.degToRad(b.lid - 90);
  }
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) {
      return;
    }
    node.castShadow = true;
    if (printMeshes.includes(node)) {
      const wrap = wrapOf(node);
      const map = wrapTexture(b, wrap);
      textures.push(map);
      const own = node.material as MeshStandardMaterial;
      const printed = trueColor(
        new MeshStandardMaterial({
          envMapIntensity: 0.15,
          map,
          metalness: 0,
          roughness: own.roughness,
          toneMapped: false,
        })
      );
      made.push(printed);
      node.material = printed;
      return;
    }
    if (screenMeshes.includes(node)) {
      // glTF texture coordinates run top-down: the picture is not flipped.
      const map = coverFit(b.picture, b.aspect, window);
      map.flipY = false;
      textures.push(map);
      // Both sides: a model's screen faces can point inward.
      const screen = new MeshBasicMaterial({
        map,
        side: DoubleSide,
        toneMapped: false,
      });
      made.push(screen);
      node.material = screen;
      return;
    }
    const swap = (m: Material): Material => {
      if (!BODY_PART.test(m.name)) {
        return m;
      }
      const body = m.clone() as MeshStandardMaterial;
      if ("color" in body && body.color instanceof Color) {
        body.color.set(finish.color);
        body.metalness = finish.metalness;
        body.roughness = finish.roughness;
      }
      made.push(body);
      return body;
    };
    node.material = Array.isArray(node.material)
      ? node.material.map(swap)
      : swap(node.material);
  });
  return {
    dispose: () => {
      for (const m of made) {
        m.dispose();
      }
      for (const t of textures) {
        t.dispose();
      }
    },
    group: fitToSize(scene),
  };
};
