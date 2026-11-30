import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { RiseTitle } from "../../../../src/components/brandGuide/RiseText";

const roots: HTMLElement[] = [];
afterEach(() => {
  for (const el of roots.splice(0)) {
    el.remove();
  }
});

const render = async (text: string) => {
  const host = document.createElement("div");
  document.body.append(host);
  roots.push(host);
  await act(async () => {
    createRoot(host).render(<RiseTitle text={text} />);
    await new Promise((done) => setTimeout(done, 50));
  });
  return host;
};

it("reads as its whole words while its letters are split to rise", async () => {
  const host = await render("Brand Identity");
  const title = host.querySelector("h2");
  expect(title?.getAttribute("aria-label")).toBe("Brand Identity");
  const letters = [...host.querySelectorAll(".rise-title__letter")];
  expect(letters.map((l) => l.textContent).join("")).toBe("BrandIdentity");
  // Each letter is one step later than the one before it, across words.
  expect(
    letters.map((l) => (l as HTMLElement).style.getPropertyValue("--i"))
  ).toEqual(letters.map((_, i) => String(i + 1)));
  expect(host.querySelectorAll(".rise-title__word")).toHaveLength(2);
});

it("rises once it is in view", async () => {
  const host = await render("Color");
  host.scrollIntoView();
  await vi.waitFor(() =>
    expect(host.querySelector("h2")?.hasAttribute("data-in")).toBe(true)
  );
});
