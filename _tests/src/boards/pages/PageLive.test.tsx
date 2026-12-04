import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  await cleanup();
});

it("puts a website page live at its address, and takes it down again", async () => {
  const realFetch = window.fetch.bind(window);
  const asked = vi.fn();
  vi.spyOn(window, "fetch").mockImplementation((input, init) => {
    const url = String(input);
    if (url.includes("part=site")) {
      asked(init?.method);
      return Promise.resolve(Response.json({ site: "viaskai" }));
    }
    if (url.includes("part=")) {
      return Promise.resolve(Response.json({ configured: false }));
    }
    return realFetch(input, init);
  });
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: null,
      route: { description: "", home: false, slug: "terms", title: "Terms" },
      version: 1,
      width: 900,
    },
    { boardId: "board" }
  );
  await page.getByRole("combobox", { name: "Live" }).click();
  await page.getByRole("option", { exact: true, name: "On (public)" }).click();
  await vi.waitFor(() => expect(latest?.route?.live).toBe(true));
  expect(asked).toHaveBeenCalledWith("POST");
  expect(latest?.route?.site).toBe("viaskai");
  await vi.waitFor(() =>
    expect(
      [...host.querySelectorAll("a")].some((a) =>
        a.href.endsWith("/s/viaskai/terms/")
      )
    ).toBe(true)
  );

  await page.getByRole("combobox", { name: "Live" }).click();
  await page
    .getByRole("option", { exact: true, name: "Off (private)" })
    .click();
  await act(() => Promise.resolve());
  expect(latest?.route?.live).toBeFalsy();
});
