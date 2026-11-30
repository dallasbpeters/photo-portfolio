import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanShadow } from "../../../../config/conceptShadow.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";
import "../../../../src/components/admin/ReviewConceptsEditor.css";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/** A card is edited as a title and a body, and drawn with a border and shadow. */

function CardHarness() {
  const [card, setCard] = useState<ReviewConceptElement>(() =>
    createConceptElement("card")
  );
  return (
    <>
      <ReviewConceptElementFields
        element={card}
        onChange={(patch) =>
          setCard({
            ...card,
            ...patch,
            ...(patch.shadow ? { shadow: cleanShadow(patch.shadow) } : {}),
          })
        }
        onDuplicate={() => undefined}
        onRemove={() => undefined}
        // A free card's look is set in its kit style; these test the look
        // controls themselves, so every one is shown.
        showAllProps
      />
      <ReviewConceptElementView element={card} />
    </>
  );
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<CardHarness />));
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const field = (name: string) => {
  const control =
    host?.querySelector(`[aria-label="${name}"]`) ??
    [...(host?.querySelectorAll("label") ?? [])]
      .find((label) => label.querySelector("span")?.textContent === name)
      ?.querySelector("textarea");
  if (
    !(
      control instanceof HTMLInputElement ||
      control instanceof HTMLTextAreaElement
    )
  ) {
    throw new Error(`No "${name}" field`);
  }
  return control;
};

const card = () => {
  const article = host?.querySelector("article");
  if (!article) {
    throw new Error("No card preview");
  }
  return article;
};

describe("concept card", () => {
  it("shows separate title and body fields", () => {
    expect(field("Card title").value).toBe("Card title");
    expect(field("Card body").value).toBe("Supporting copy goes here.");
  });

  it("draws the title and body as separate parts", async () => {
    await userEvent.clear(field("Card title"));
    await userEvent.type(field("Card title"), "Pricing");
    await userEvent.clear(field("Card body"));
    await userEvent.type(field("Card body"), "Plans for every team.");

    expect(card().querySelector("strong")?.textContent).toBe("Pricing");
    expect(card().querySelector("p")?.textContent).toBe(
      "Plans for every team."
    );
  });

  it("shows the icon picked for it, and none by default", async () => {
    expect(card().querySelector("svg")).toBeNull();
    const picker = host?.querySelector('[aria-label="Card icon"]');
    if (!(picker instanceof HTMLElement)) {
      throw new Error("No card icon picker");
    }
    await userEvent.click(picker);
    // Searched for: the picker can open on a long list from an earlier pick.
    await userEvent.type(
      host?.querySelector(
        'input[type="search"][placeholder="Search icons…"]'
      ) as HTMLElement,
      "favourite"
    );
    await expect
      .poll(() => host?.querySelector('[role="option"][title="Favourite"]'), {
        timeout: 15_000,
      })
      .not.toBeNull();
    const heart = host?.querySelector('[role="option"][title="Favourite"]');
    if (!(heart instanceof HTMLElement)) {
      throw new Error("No Favourite icon in the picker");
    }
    // Clicked as itself: by name, "Favourite" matches every heart icon.
    act(() => heart.click());
    // The icon map loads in its own chunk, so the drawing lands a tick later.
    await expect.poll(() => card().querySelector("svg")).not.toBeNull();
  });

  it("sizes the title and the body separately", async () => {
    await userEvent.clear(field("Title size"));
    await userEvent.type(field("Title size"), "24");
    await userEvent.clear(field("Body size"));
    await userEvent.type(field("Body size"), "12");

    expect(getComputedStyle(card()).fontSize).toBe("24px");
    const body = card().querySelector("p");
    expect(body && getComputedStyle(body).fontSize).toBe("12px");
  });

  it("selects Custom from a preset, edits the shadow and switches back", async () => {
    const preset = page.getByRole("combobox", { name: "Shadow preset" });
    const initial = card().style.boxShadow;
    await preset.click();
    await page.getByRole("option", { exact: true, name: "Custom" }).click();
    await expect.element(preset).toHaveTextContent("Custom");
    expect(card().style.boxShadow).toBe(initial);
    await page
      .getByRole("spinbutton", { exact: true, name: "Blur" })
      .fill("31");
    expect(card().style.boxShadow).toContain("31px");
    await preset.click();
    await page.getByRole("option", { exact: true, name: "None" }).click();
    expect(card().style.boxShadow).toBe("none");
    await expect.element(preset).toHaveTextContent("None");
  });

  it("sizes and colors the icon, and tunes the shadow", async () => {
    const picker = host?.querySelector('[aria-label="Card icon"]');
    await userEvent.click(picker as HTMLElement);
    // Searched for, as the picker can open on a long list from an earlier
    // pick; the list loads in its own chunk, so wait for the match.
    await userEvent.type(
      host?.querySelector(
        'input[type="search"][placeholder="Search icons…"]'
      ) as HTMLElement,
      "favourite"
    );
    const favourite = () =>
      host?.querySelector('[role="option"][title="Favourite"]');
    await expect.poll(favourite, { timeout: 15_000 }).not.toBeNull();
    act(() => (favourite() as HTMLElement).click());
    await userEvent.clear(field("Icon size"));
    await userEvent.type(field("Icon size"), "40");
    await expect
      .poll(() => card().querySelector("svg")?.getAttribute("width"))
      .toBe("40");

    await userEvent.clear(field("Blur"));
    await userEvent.type(field("Blur"), "30");
    expect(card().style.boxShadow).toContain("30px");
    expect(
      host?.querySelector('[aria-label="Shadow preset"]')?.textContent
    ).toContain("Custom");
  });

  it("finds an icon outside the curated set and draws it from the saved drawing", async () => {
    await userEvent.click(
      host?.querySelector('[aria-label="Card icon"]') as HTMLElement
    );
    const search = host?.querySelector(
      'input[type="search"][placeholder="Search icons…"]'
    );
    await userEvent.type(search as HTMLElement, "rocket 01");
    await expect
      .poll(() => host?.querySelector('[role="option"][title="Rocket 01"]'), {
        timeout: 15_000,
      })
      .not.toBeNull();
    await userEvent.click(
      host?.querySelector('[role="option"][title="Rocket 01"]') as HTMLElement
    );
    expect(card().querySelector("svg path")).not.toBeNull();
  });

  it("folds the element to its name and first line, and opens again", async () => {
    const toggle = host?.querySelector(
      ".review-concepts__element-toggle"
    ) as HTMLElement;
    await userEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(host?.querySelector('[aria-label="Card title"]')).toBeNull();
    expect(toggle.textContent).toContain("Card title");

    await userEvent.click(toggle);
    expect(host?.querySelector('[aria-label="Card title"]')).not.toBeNull();
  });

  it("has a border and a shadow", () => {
    const style = getComputedStyle(card());
    expect(style.borderTopWidth).toBe("1px");
    expect(style.borderTopStyle).toBe("solid");
    expect(style.boxShadow).not.toBe("none");
  });
});
