import "../../../index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";

/**
 * A button, an input and a select of one size are one height, and the
 * small size is smaller than the default (docs/plans/
 * simplify-the-platform.md). A Select trigger shares the Input's sizes.
 */
it("draws a button and an input of one size at one height", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  await act(() => {
    createRoot(host).render(
      <div>
        <Button data-test="b-xs" size="xs">
          Small
        </Button>
        <Button data-test="b-sm" size="sm">
          Small
        </Button>
        <Button data-test="b-md">Default</Button>
        <Button data-test="b-lg" size="lg">
          Large
        </Button>
        <Input data-test="i-sm" size="sm" />
        <Input data-test="i-md" />
        <Input data-test="i-lg" size="lg" />
      </div>
    );
  });
  const h = (id: string) =>
    Math.round(
      host.querySelector(`[data-test="${id}"]`)?.getBoundingClientRect()
        .height ?? 0
    );
  expect(h("b-xs")).toBe(28);
  expect(h("b-sm")).toBe(h("i-sm"));
  expect(h("b-md")).toBe(h("i-md"));
  expect(h("b-lg")).toBe(h("i-lg"));
  expect(h("b-sm")).toBeLessThan(h("b-md"));
  expect(h("b-md")).toBeLessThan(h("b-lg"));
  host.remove();
});
