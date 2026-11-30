import { expect, it } from "vitest";
import { FILTERS } from "../../../../src/boards/filters/filterLibrary";
import { filterStack } from "../../../../src/boards/filters/filterModel";
import {
  type ShaderLayer,
  shaderMeta,
} from "../../../../src/boards/shaders/shaderConfig";

it("builds every filter from effects and settings the library has", () => {
  const problems: string[] = [];
  for (const filter of FILTERS) {
    filter.effects.forEach((effect, index) => {
      const meta = shaderMeta(effect.name);
      if (!meta) {
        problems.push(`${filter.name}: no effect ${effect.name}`);
        return;
      }
      const keys = new Set(meta.props.map((p) => p.key));
      for (const key of Object.keys(effect.props ?? {})) {
        if (!keys.has(key)) {
          problems.push(`${filter.name}: ${effect.name} has no ${key}`);
        }
      }
      for (const control of filter.controls) {
        for (const [at, key] of control.to) {
          if (at === index && !keys.has(key)) {
            problems.push(
              `${filter.name}: ${control.label} → ${effect.name}.${key}`
            );
          }
        }
      }
    });
    for (const control of filter.controls) {
      for (const [at] of control.to) {
        if (!filter.effects[at]) {
          problems.push(
            `${filter.name}: ${control.label} points past the stack`
          );
        }
      }
    }
  }
  expect(problems).toEqual([]);
});

it("sets a control's value into every setting it drives", () => {
  const riso = FILTERS.find((f) => f.id === "risoprint");
  expect(riso).toBeTruthy();
  if (!riso) {
    return;
  }
  const stack = filterStack(riso, { id: "risoprint", values: { dots: 120 } });
  // The chain: the top effect holds the next, down to the first applied.
  let layer: ShaderLayer | undefined = stack.layers[0];
  const names: string[] = [];
  while (layer) {
    names.push(layer.name);
    if (layer.name === "Halftone") {
      expect(layer.props.frequency).toBe(120);
    }
    layer = layer.children?.[0];
  }
  expect(names).toEqual(riso.effects.map((e) => e.name));
});
