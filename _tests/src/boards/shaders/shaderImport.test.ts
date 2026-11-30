import { expect, it } from "vitest";
import { importShader } from "../../../../src/boards/shaders/shaderImport";
import { reactSource } from "../../../../src/boards/shaders/shaderReact";

const shape = (result: ReturnType<typeof importShader>) => {
  if (!result.ok) {
    throw new Error(result.error);
  }
  const strip = (layers: typeof result.config.layers): unknown[] =>
    layers.map((l) => ({
      name: l.name,
      props: l.props,
      ...(l.children ? { children: strip(l.children) } : {}),
    }));
  return strip(result.config.layers);
};

it("reads the React code shaders.com copies", () => {
  const code = `import { Shader, LinearGradient, Circle, Blur } from "shaders/react";

export default function Noir() {
  return (
    <Shader style={{ width: "100%", height: "100%" }}>
      <LinearGradient colorA="#2a2928" colorB='#141416' angle={135} />
      <Blur intensity={60}>
        <Circle color="#efe9dd" radius={0.75} center={{ x: 0.7, y: 0.4 }} />
      </Blur>
    </Shader>
  );
}`;
  expect(shape(importShader(code))).toEqual([
    {
      name: "LinearGradient",
      props: { angle: 135, colorA: "#2a2928", colorB: "#141416" },
    },
    {
      children: [
        {
          name: "Circle",
          props: { center: { x: 0.7, y: 0.4 }, color: "#efe9dd", radius: 0.75 },
        },
      ],
      name: "Blur",
      props: { intensity: 60 },
    },
  ]);
});

it("reads a JSON tree and this app's own stack", () => {
  const tree = JSON.stringify({
    components: [
      { props: { colorA: "#000000" }, type: "LinearGradient" },
      { children: [{ name: "Circle", radius: 0.5 }], type: "Blur" },
    ],
  });
  expect(shape(importShader(tree))).toEqual([
    { name: "LinearGradient", props: { colorA: "#000000" } },
    {
      children: [{ name: "Circle", props: { radius: 0.5 } }],
      name: "Blur",
      props: {},
    },
  ]);
  const own = JSON.stringify({
    layers: [{ id: "a", name: "Plasma", props: { speed: 2 } }],
  });
  expect(shape(importShader(own))).toEqual([
    { name: "Plasma", props: { speed: 2 } },
  ]);
});

it("takes back what this app exports", () => {
  const code = reactSource(
    [{ id: "a", name: "Plasma", props: { speed: 2 } }],
    null,
    "Test"
  );
  expect(shape(importShader(code))).toEqual([
    { name: "Plasma", props: { speed: 2 } },
  ]);
});

it("says what it doesn't know, and when there is nothing", () => {
  const bad = importShader("<Shader><NotAShader /></Shader>");
  expect(bad.ok).toBe(false);
  expect(bad.ok ? "" : bad.error).toContain("NotAShader");
  expect(importShader("hello").ok).toBe(false);
  expect(importShader("").ok).toBe(false);
});
