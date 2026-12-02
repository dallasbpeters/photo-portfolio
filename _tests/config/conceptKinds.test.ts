import { expect, it } from "vitest";
import { layerText } from "../../config/conceptKinds.js";

it("names a layer by its given name, else its first line of text", () => {
  expect(layerText({ layerName: "Hero", text: "Welcome" })).toBe("Hero");
  expect(layerText({ text: "  Welcome  \nback" })).toBe("Welcome");
  expect(layerText({ layerName: "", text: "" })).toBe("");
});
