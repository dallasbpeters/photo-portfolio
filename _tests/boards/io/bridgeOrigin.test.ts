import { describe, expect, it } from "vitest";
import { bridgeOriginOf } from "../../../boards/io/affinity";

describe("bridgeOriginOf", () => {
  it("uses the local bridge when the variable is blank", () => {
    expect(bridgeOriginOf("")).toBe("http://localhost:4123");
    expect(bridgeOriginOf("  ")).toBe("http://localhost:4123");
    expect(bridgeOriginOf(undefined)).toBe("http://localhost:4123");
    expect(bridgeOriginOf("undefined")).toBe("http://localhost:4123");
  });

  it("keeps a set address, without a trailing slash", () => {
    expect(bridgeOriginOf("http://127.0.0.1:5000/")).toBe(
      "http://127.0.0.1:5000"
    );
  });
});
