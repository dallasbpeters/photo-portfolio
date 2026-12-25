import "../../../index.css";
import "../../../components/admin/EditorShell.css";
import "../../../boards/pages/PageCanvasEditor.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { MemoryRouter, Route, Routes } from "../../support/nextRouter";

/**
 * The admin's sections are a rail down the left on a wide screen, not a row
 * of tabs across the top, and a scrolling row under the bar on a phone.
 */

// CI has no PostHog key, and the real module stops without one.
vi.mock("../../../lib/posthog", () => ({
  default: { capture: vi.fn(), identify: vi.fn(), reset: vi.fn() },
}));
vi.mock("../../../services/sharingService", () => ({
  sharingApi: {
    me: () => Promise.resolve({ email: "a@b.c", id: "u1", role: "admin" }),
  },
}));
vi.mock("../../../services/portfolioService", async (original) => ({
  ...(await original<object>()),
  authStorage: {
    getToken: () => "token",
    getUser: () => null,
    setToken: vi.fn(),
  },
}));
vi.mock("../../../components/admin/NotificationBell", () => ({
  NotificationBell: () => null,
}));
vi.mock("../../../hooks/useNewVersion", () => ({
  useNewVersion: () => undefined,
}));
vi.mock("../../../theme/SiteSettingsProvider", () => ({
  useSiteSettings: () => ({
    settings: { shortName: "Test", theme: { background: "#000" } },
  }),
}));

const { AdminShell } = await import("../../../app/spa-pages/AdminPage");

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
});

/** The admin shell with no section inside it, so only the shell draws. */
const show = async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() => {
    root?.render(
      <MemoryRouter initialEntries={["/admin/nowhere"]}>
        <Routes>
          <Route element={<AdminShell>{null}</AdminShell>} path="/admin/*" />
        </Routes>
      </MemoryRouter>
    );
  });
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
  const rail = host.querySelector<HTMLElement>(
    'nav[aria-label="Admin sections"]'
  );
  const bar = host.querySelector<HTMLElement>(".admin-page__bar");
  const main = host.querySelector<HTMLElement>(".admin-page__main");
  if (!(rail && bar && main)) {
    throw new Error("The admin shell did not draw");
  }
  return { bar, main, rail };
};

it("puts the sections in a rail down the left on a wide screen", async () => {
  await page.viewport(1280, 800);
  const { bar, main, rail } = await show();
  // The links are no longer in the top bar.
  expect(bar.querySelector(".admin-page__section")).toBeNull();
  const box = rail.getBoundingClientRect();
  expect(box.left).toBe(0);
  expect(box.top).toBe(0);
  expect(box.width).toBeLessThanOrEqual(256);
  expect(box.height).toBe(800);
  // One section per line, the first below the bar.
  const links = [...rail.querySelectorAll("a")];
  expect(links.length).toBeGreaterThan(10);
  const [first, second] = links.map((a) => a.getBoundingClientRect());
  expect(first?.top).toBeGreaterThanOrEqual(bar.getBoundingClientRect().bottom);
  expect(second?.left).toBe(first?.left);
  expect(second?.top).toBeGreaterThan(first?.top ?? 0);
  // The panel starts right of the rail.
  expect(Number.parseFloat(getComputedStyle(main).paddingLeft)).toBeGreaterThan(
    box.width
  );
});

it("keeps a scrolling row under the bar on a phone", async () => {
  await page.viewport(390, 800);
  const { bar, rail } = await show();
  const links = [...rail.querySelectorAll("a")].map((a) =>
    a.getBoundingClientRect()
  );
  expect(links[1]?.top).toBe(links[0]?.top);
  expect(links[0]?.top).toBeGreaterThanOrEqual(
    bar.getBoundingClientRect().bottom
  );
  expect(rail.scrollWidth).toBeGreaterThan(rail.clientWidth);
});

it("starts an editor's own side panel where the rail ends", async () => {
  await page.viewport(1440, 900);
  const { main, rail } = await show();
  // The brand kit and review editors pin a panel to the window's left.
  const shell = document.createElement("div");
  shell.className = "editor-shell";
  const panel = document.createElement("aside");
  panel.className = "editor-shell__panel";
  shell.append(panel);
  main.append(shell);
  const railRight = rail.getBoundingClientRect().right;
  expect(Math.round(panel.getBoundingClientRect().left)).toBe(
    Math.round(railRight)
  );
  // Nothing pushes the page wider than the window.
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(1440);
});

it("opens the page builder beside the rail, not over it", async () => {
  await page.viewport(1440, 900);
  const { rail } = await show();
  expect(document.documentElement.classList.contains("admin-rail")).toBe(true);
  // The page builder opens full screen, outside the admin page's markup.
  const builder = document.createElement("div");
  builder.className = "page-builder";
  document.body.append(builder);
  expect(Math.round(builder.getBoundingClientRect().left)).toBe(
    Math.round(rail.getBoundingClientRect().right)
  );
  builder.remove();
});
