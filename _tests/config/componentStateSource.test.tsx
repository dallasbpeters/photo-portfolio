import type React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { commands } from "vitest/browser";
import { componentSource } from "../../config/componentSource.js";
import { createStatefulComponent } from "../../config/componentStates.js";
import { createConceptElement } from "../../config/conceptDefaults.js";

/**
 * The exported code runs: it is compiled as a project would compile it,
 * rendered, and used, and its state follows the pointer as on the page.
 */

/**
 * The exported files written into the project and imported: Vite compiles
 * them exactly as a project would. Returns the component, and a cleanup.
 */
const load = async (tsx: string, css: string, name: string) => {
  const dir = "_tests/tmp-export";
  await commands.writeFile(`${dir}/${name}.tsx`, tsx);
  await commands.writeFile(`${dir}/${name}.css`, css);
  const module = (await import(
    /* @vite-ignore */ `/${dir}/${name}.tsx?t=${Date.now()}`
  )) as Record<string, React.ComponentType<Record<string, unknown>>>;
  return {
    component: module[name],
    done: async () => {
      await commands.removeFile(`${dir}/${name}.tsx`);
      await commands.removeFile(`${dir}/${name}.css`);
    },
  };
};

const button = () => {
  const component = createStatefulComponent();
  component.group = {
    elements: ["Rest", "Hover", "Pressed"].map((name) => ({
      ...createConceptElement("text"),
      stateName: name,
      text: name,
    })),
    stateful: true,
    triggers: [
      { from: 0, on: "hover", to: 1 },
      { from: 1, on: "press", to: 2 },
    ],
  };
  return component;
};

const pointer = (el: Element, type: string) =>
  act(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true }));
  });

it("exports a stateful component as React that hovers and presses as on the page", async () => {
  const { css, tsx } = componentSource(button(), "BookButton");
  expect(tsx).toContain(
    'export type GroupBookbuttonVariant = "Rest" | "Hover" | "Pressed"'
  );
  expect(tsx).not.toContain("Component state");
  const loaded = await load(tsx, css, "GroupBookbutton");
  const BookButton = loaded.component;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const told: string[] = [];
  await act(() =>
    root.render(<BookButton onVariantChange={(v: string) => told.push(v)} />)
  );
  const el = host.firstElementChild as HTMLElement;
  expect(el.dataset.variant).toBe("Rest");
  // React listens for enter and leave through over and out.
  await pointer(el, "pointerover");
  expect(el.dataset.variant).toBe("Hover");
  await pointer(el, "pointerdown");
  expect(el.dataset.variant).toBe("Pressed");
  await pointer(el, "pointerup");
  expect(el.dataset.variant).toBe("Hover");
  await act(() => {
    el.dispatchEvent(
      new PointerEvent("pointerout", {
        bubbles: true,
        relatedTarget: document.body,
      })
    );
  });
  expect(el.dataset.variant).toBe("Rest");
  expect(told).toEqual(["Hover", "Pressed", "Hover", "Rest"]);
  // Set from outside, it shows what it is given.
  await act(() => root.render(<BookButton variant="Pressed" />));
  expect((host.firstElementChild as HTMLElement).dataset.variant).toBe(
    "Pressed"
  );
  await act(() => root.unmount());
  host.remove();
  await loaded.done();
});
