import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AgentationTool } from "../../../src/components/AgentationTool";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = "cyan_admin_token";
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.removeItem(KEY);
});

/** The toolbar: drawn inside a shadow root of its own. */
const toolbar = () =>
  [...document.querySelectorAll("*")]
    .map((el) => el.shadowRoot)
    .find((shadow) => shadow?.querySelector("[data-feedback-toolbar]")) ?? null;

it("shows nothing to a visitor", async () => {
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={["/board/abc"]}>
        <AgentationTool />
      </MemoryRouter>
    )
  );
  await new Promise((r) => setTimeout(r, 300));
  expect(host.innerHTML).toBe("");
  expect(toolbar()).toBeNull();
});

it("loads the toolbar for a signed-in user, on a board too", async () => {
  localStorage.setItem(KEY, "token");
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={["/board/abc"]}>
        <AgentationTool />
      </MemoryRouter>
    )
  );
  await vi.waitFor(() => expect(toolbar()).not.toBeNull(), { timeout: 10_000 });
});
