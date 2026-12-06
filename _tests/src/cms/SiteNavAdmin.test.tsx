import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { SiteNav } from "../../../src/cms/SiteNav";
import { authStorage } from "../../../src/services/portfolioService";

/** The public nav offers the admin to a signed-in owner, never to a visitor. */

afterEach(() => vi.restoreAllMocks());

const navLinks = async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(() =>
    root.render(
      <MemoryRouter>
        <SiteNav
          pages={[
            { icon: null, id: "1", order: 0, slug: "about", title: "About" },
          ]}
        />
      </MemoryRouter>
    )
  );
  const links = [...host.querySelectorAll("a")].map((a) =>
    a.getAttribute("href")
  );
  await act(() => root.unmount());
  return links;
};

it("adds Admin last when signed in", async () => {
  vi.spyOn(authStorage, "getUser").mockReturnValue({} as never);
  expect(await navLinks()).toEqual(["/about", "/admin"]);
});

it("leaves it out for a visitor", async () => {
  vi.spyOn(authStorage, "getUser").mockReturnValue(null);
  expect(await navLinks()).toEqual(["/about"]);
});
