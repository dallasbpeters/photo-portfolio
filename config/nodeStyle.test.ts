import { describe, expect, it } from "vitest";
import { cleanNodeStyle, nodeFontFamily, nodeStyleVars } from "./nodeStyle";

describe("a kit's node style", () => {
  it("keeps well-formed values and drops the rest", () => {
    expect(
      cleanNodeStyle({
        background: "#FBFAF7",
        border: "red",
        radius: 900,
        shadow: "glow",
        titleFont: "g:Archivo",
      })
    ).toEqual({ background: "#fbfaf7", radius: 40, titleFont: "g:Archivo" });
  });

  it("keeps a color linked to the palette, so it follows the palette", () => {
    const linked = "var(--kit-qlm8xc, #0b1112)";
    expect(cleanNodeStyle({ background: linked })).toEqual({
      background: linked,
    });
  });

  it("is nothing when nothing is set, so the board keeps its own look", () => {
    expect(cleanNodeStyle({})).toBeNull();
    expect(nodeStyleVars(null)).toEqual({});
  });

  it("sets only the properties the kit chose", () => {
    const vars = nodeStyleVars({ handleImage: "#c2410c", radius: 12 });
    expect(vars).toEqual({
      "--node-handle-image": "#c2410c",
      "--node-radius": "12px",
    });
  });

  it("names a font by its family, whatever source it comes from", () => {
    expect(nodeFontFamily("g:Public Sans")).toContain('"Public Sans"');
    expect(nodeFontFamily("a:abc1234:proxima-nova")).toContain(
      '"proxima-nova"'
    );
  });
});
