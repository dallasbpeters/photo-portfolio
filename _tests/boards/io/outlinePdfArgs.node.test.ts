import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import loadGhostscript from "@okathira/ghostpdl-wasm";
import { describe, expect, it } from "vitest";
import { outlinePdfArgs } from "../../../boards/io/outlinePdfArgs";

const EMPTY_PROFILE = /\/N 3\s*\/Length 0\b/;
const JPEG = /\/DCTDecode|\/DCT\b/;

/** The print path's Ghostscript pass over a PDF Chromium printed. */
const outline = async (cmyk: boolean): Promise<string> => {
  const wasm = createRequire(import.meta.url).resolve(
    "@okathira/ghostpdl-wasm/gs.wasm"
  );
  const gs = await loadGhostscript({
    locateFile: () => wasm,
    print: () => undefined,
    printErr: () => undefined,
  });
  gs.FS.writeFile(
    "in.pdf",
    readFileSync(
      new URL("../../fixtures/chromium-picture.pdf", import.meta.url)
    )
  );
  // Objects left uncompressed, so the test can read them.
  const args = outlinePdfArgs(cmyk);
  args.splice(-2, 0, "-dWriteObjStms=false");
  expect(gs.callMain(args)).toBe(0);
  return Buffer.from(gs.FS.readFile("out.pdf")).toString("latin1");
};

/**
 * Chromium tags every picture with a colour profile. Left as it was,
 * Ghostscript wrote that profile empty, and the business cards' pictures
 * printed as nothing.
 */
describe("the print path's Ghostscript pass", () => {
  it("keeps a picture's colour readable in RGB", async () => {
    const pdf = await outline(false);
    expect(pdf).not.toMatch(EMPTY_PROFILE);
  }, 60_000);

  it("keeps pictures lossless, not re-saved as JPEG", async () => {
    const pdf = await outline(false);
    expect(pdf).not.toMatch(JPEG);
  }, 60_000);
});
