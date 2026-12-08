import { expect, it } from "vitest";
import {
  namePaletteVars,
  paletteExportNames,
} from "../../config/paletteNames.js";

/** A kit exports its colours under their names, not their ids. */

const PALETTE = [
  { id: "qlm8xc", name: "Ink", role: "text", value: "#0b1112" },
  { id: "1f3kt7o", name: "Paper", role: "background", value: "#f6efdf" },
  { id: "zz1", name: "Ink", role: "text", value: "#111111" },
  { id: "abc", name: "", role: "accent", value: "#c63b2e" },
  { id: "def", name: "Font Red", role: "accent", value: "#9d2d24" },
  { id: "qkfqxo", name: "Kit qkfqxo", role: "button", value: "#0a4212" },
];

it("names each colour by its name, then its role; a repeat gets -2", () => {
  const names = paletteExportNames(PALETTE);
  expect(names.get("qlm8xc")).toBe("ink");
  expect(names.get("1f3kt7o")).toBe("paper");
  expect(names.get("zz1")).toBe("ink-2");
  expect(names.get("abc")).toBe("accent");
  // Never clashes with the kit's own font variables.
  expect(names.get("def")).toBe("color-font-red");
  // A name the editor made up is no name: the role is used instead.
  expect(names.get("qkfqxo")).toBe("button");
});

it("renames every use, leaving other kit variables alone", () => {
  const css = {
    css: ".b { color: var(--kit-qlm8xc, #0b1112); font-family: var(--kit-font-fk3j2te, x); }",
  };
  expect(namePaletteVars(css, paletteExportNames(PALETTE)).css).toBe(
    ".b { color: var(--kit-ink, #0b1112); font-family: var(--kit-font-fk3j2te, x); }"
  );
});
