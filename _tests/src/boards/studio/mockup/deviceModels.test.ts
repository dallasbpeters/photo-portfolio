import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";
import { expect, it } from "vitest";
import {
  dressDeviceModel,
  loadDeviceModel,
} from "../../../../../src/boards/studio/mockup/deviceModels";
import { MOCKUP_DEFAULTS } from "../../../../../src/boards/studio/mockup/settings";

const picture = () => new CanvasTexture(document.createElement("canvas"));

/** A stand-in for a GLB: a body, and a screen named as the README asks. */
const model = (screenName: string) => {
  const g = new Group();
  const body = new Mesh(
    new BoxGeometry(1, 2, 0.1),
    new MeshStandardMaterial({ color: "#ff00ff", name: "Body" })
  );
  const screen = new Mesh(new PlaneGeometry(0.9, 1.9), new MeshBasicMaterial());
  screen.name = screenName;
  screen.position.z = 0.051;
  g.add(body, screen);
  return g;
};

const build = {
  aspect: 0.5,
  color: "#f4f2ed",
  finish: "silver" as const,
  gloss: MOCKUP_DEFAULTS.gloss,
  kind: "phone" as const,
  lid: 90,
  picture: picture(),
};

it("puts the picture on the screen and the finish on the body", () => {
  const dressed = dressDeviceModel(model("Display_Glass"), build);
  expect(dressed).not.toBeNull();
  const meshes: Mesh[] = [];
  dressed?.group.traverse((n) => {
    if (n instanceof Mesh) {
      meshes.push(n);
    }
  });
  const screen = meshes.find((m) => m.name === "Display_Glass");
  const body = meshes.find((m) => m !== screen);
  if (!(screen && body)) {
    throw new Error("the model lost a part");
  }
  const { map } = screen.material as MeshBasicMaterial;
  expect(map?.image).toBe(build.picture.image);
  expect(map?.flipY).toBe(false);
  const { color } = body.material as MeshStandardMaterial;
  expect(color.getHexString()).toBe("d8d9dc");
  dressed?.dispose();
});

it("refuses a model with no screen, so the drawn shape is used", () => {
  expect(dressDeviceModel(model("Glass"), build)).toBeNull();
});

it("finds no model when there is no file", async () => {
  expect(await loadDeviceModel("monitor", "black")).toBeNull();
});

it("loads a phone in its finish, with its screen cut out", async () => {
  const phone = await loadDeviceModel("phone", "gold");
  expect(phone).not.toBeNull();
  const dressed = phone ? dressDeviceModel(phone, build) : null;
  expect(dressed).not.toBeNull();
  dressed?.dispose();
});
