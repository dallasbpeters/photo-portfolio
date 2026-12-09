import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../../../src/lib/posthog", () => ({ default: { capture: vi.fn() } }));

const { AppErrorBoundary } = await import(
  "../../../src/components/AppErrorBoundary"
);

/** A page that throws while drawing: a reload after a deploy, or a message. */

let root: Root | null = null;
let host: HTMLElement | null = null;

beforeEach(() => {
  sessionStorage.clear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  vi.restoreAllMocks();
});

const Throws = ({ message }: { message: string }): never => {
  throw new TypeError(message);
};

const mount = (message: string, reload: () => void) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <AppErrorBoundary reload={reload}>
        <Throws message={message} />
      </AppErrorBoundary>
    )
  );
};

it("reloads once for a chunk a deploy removed", () => {
  const reload = vi.fn();
  mount(
    "Failed to fetch dynamically imported module: https://x.test/assets/a.js",
    reload
  );
  expect(reload).toHaveBeenCalledTimes(1);
  expect(host?.textContent).toContain("updated while it was open");
});

it("doesn't reload again straight after a reload", () => {
  const reload = vi.fn();
  sessionStorage.setItem("chunk-reload-at", String(Date.now()));
  mount("Importing a module script failed.", reload);
  expect(reload).not.toHaveBeenCalled();
  expect(host?.querySelector("button")?.textContent).toBe("Reload");
});

it("shows any other failure instead of a blank page", () => {
  const reload = vi.fn();
  mount("Cannot read properties of undefined (reading 'x')", reload);
  expect(reload).not.toHaveBeenCalled();
  expect(host?.textContent).toContain("reading 'x'");
  act(() => host?.querySelector("button")?.click());
  expect(reload).toHaveBeenCalledTimes(1);
});
