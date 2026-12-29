import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminThemeToggle } from "../../../components/admin/AdminThemeToggle";
import { ADMIN_THEME_KEY, toneOf } from "../../../theme/adminTheme";

const site = vi.hoisted(() => ({ background: "#000000" }));

vi.mock("../../../theme/SiteSettingsProvider", () => ({
  useSiteSettings: () => ({ settings: { theme: site } }),
}));

let host: HTMLDivElement;
let root: Root;
const html = document.documentElement;

const draw = () => {
  act(() => root.render(<AdminThemeToggle />));
  return host.querySelector("button") as HTMLButtonElement;
};

beforeEach(() => {
  localStorage.removeItem(ADMIN_THEME_KEY);
  site.background = "#000000";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.removeItem(ADMIN_THEME_KEY);
});

it("reads a ground as dark or light, in any form a theme stores", () => {
  expect(toneOf("#000")).toBe("dark");
  expect(toneOf("oklch(7.3% 0 0)")).toBe("dark");
  expect(toneOf("#fafafa")).toBe("light");
  expect(toneOf("oklch(98% 0.004 265)")).toBe("light");
  // Not a color: the dark ground these pages always had.
  expect(toneOf("nonsense")).toBe("dark");
});

it("leaves the site's theme alone until it is pressed, then goes light", () => {
  const button = draw();
  expect(button.getAttribute("aria-label")).toBe(
    "Theme: Dark. Switch to Light."
  );
  expect(html.dataset.adminTheme).toBeUndefined();

  act(() => button.click());
  expect(html.dataset.adminTheme).toBe("light");
  expect(html.classList.contains("dark")).toBe(false);
  expect(localStorage.getItem(ADMIN_THEME_KEY)).toBe("light");

  // Back to the site's own tone: nothing is drawn over it.
  act(() => button.click());
  expect(html.dataset.adminTheme).toBeUndefined();
});

it("keeps the choice, and gives the page back when it is left", () => {
  localStorage.setItem(ADMIN_THEME_KEY, "light");
  draw();
  expect(html.dataset.adminTheme).toBe("light");
  act(() => root.unmount());
  expect(html.dataset.adminTheme).toBeUndefined();
  root = createRoot(host);
});

it("offers dark on a site whose own theme is light", () => {
  site.background = "#ffffff";
  const button = draw();
  expect(button.getAttribute("aria-label")).toBe(
    "Theme: Light. Switch to Dark."
  );
  act(() => button.click());
  expect(html.dataset.adminTheme).toBe("dark");
  expect(html.classList.contains("dark")).toBe(true);
});

it("draws the components dark on a dark site, even from a light computer", () => {
  html.classList.remove("dark");
  draw();
  expect(html.dataset.adminTheme).toBeUndefined();
  expect(html.classList.contains("dark")).toBe(true);
});
