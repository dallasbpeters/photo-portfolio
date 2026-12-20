import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  cleanup,
  latest,
  mount,
  pickSection,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

/**
 * The Stage header's opening card button: its link is picked as any link
 * is (a bare domain becomes https://), and words with no usable link say
 * why no button shows.
 */

afterEach(async () => {
  await cleanup();
});

const card = () =>
  latest?.sections?.[0]?.stage?.frontCard as
    | Record<string, unknown>
    | undefined;

it("links the opening card's button to a typed domain, and draws it", async () => {
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: null,
      sections: cleanPageSections([
        {
          anchor: "menu",
          id: "menu",
          placement: "stage",
          stage: {
            frontCard: {
              sectionCtaLabel: "Book a call",
              sectionText: "Words",
              sectionTitle: "Pretext",
            },
            links: [],
          },
        },
      ]),
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await pickSection("Stage header");
  // Words and no link: the panel says why there is no button.
  await expect
    .element(
      page.getByText("The button shows once it has a link", { exact: false })
    )
    .toBeInTheDocument();
  const link = page.getByRole("combobox", { name: "Button link" });
  await link.click();
  await userEvent.type(link, "example.com/call");
  await userEvent.keyboard("{Tab}");
  await expect
    .poll(() => card()?.sectionCtaUrl)
    .toBe("https://example.com/call");
  await expect
    .poll(() =>
      [...document.querySelectorAll("a")]
        .filter((a) => a.textContent === "Book a call")
        .map((a) => a.getAttribute("href"))
    )
    .toContain("https://example.com/call");
  await expect
    .element(
      page.getByText("The button shows once it has a link", { exact: false })
    )
    .not.toBeInTheDocument();
});
