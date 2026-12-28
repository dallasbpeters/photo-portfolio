import { describe, expect, it } from "vitest";
import { isClientModel } from "../../../boards/creative/generateModels";

describe("isClientModel", () => {
  it("offers clients the general models", () => {
    expect(isClientModel({ id: "openai/gpt-image-2" })).toBe(true);
    expect(isClientModel({ id: "fal-ai/flux-2" })).toBe(true);
    expect(isClientModel({ id: "lora/text-poster" })).toBe(true);
  });

  it("hides other clients' trained styles and RoleModel's own", () => {
    expect(isClientModel({ id: "trained/mitchcoveribz3" })).toBe(false);
    expect(isClientModel({ id: "lora/rolemodel-style" })).toBe(false);
  });
});
