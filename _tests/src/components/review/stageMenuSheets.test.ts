import { expect, it } from "vitest";
import { observeStageMenuSheets } from "../../../../src/components/review/stageMenuSheets";

it("paints the first and last links on their own sheets when the menu opens again", async () => {
  const fixture = document.createElement("div");
  document.body.append(fixture);
  const header = document.createElement("header");
  header.innerHTML =
    '<button class="stm-trigger" aria-controls="sheet-test" aria-expanded="true"></button>';
  fixture.id = "main";
  fixture.append(header);
  const close = observeStageMenuSheets(header, [
    { sectionImage: "https://images.example/company.jpg" },
    {},
    { sectionImage: "https://images.example/contact.jpg" },
  ]);
  const checkOpening = async (last: boolean) => {
    const stack = document.createElement("div");
    stack.className = "stm-layer";
    stack.innerHTML =
      '<div class="stm-spine">Contact</div><div class="stm-spine">About</div><div class="stm-spine">Company</div>';
    const dialog = document.createElement("div");
    dialog.className = "stm-layer";
    dialog.innerHTML =
      '<div id="sheet-test"><a class="stm-link" href="#company">Company</a><a class="stm-link" href="#about">About</a><a class="stm-link" href="#contact">Contact</a></div>';
    fixture.append(stack, dialog);
    await Promise.resolve();
    const [contact, about, company] = Array.from(
      stack.querySelectorAll<HTMLElement>(".stm-spine")
    );
    expect(contact.style.backgroundImage).toContain("/contact.jpg");
    expect(about.style.backgroundImage).toBe("");
    expect(company.style.backgroundImage).toContain("/company.jpg");
    expect(company.textContent).toBe("Company");
    const active = dialog.querySelectorAll<HTMLAnchorElement>("a");
    active[2].focus();
    await Promise.resolve();
    expect(
      fixture.querySelector<HTMLElement>("[data-stage-section-image]")?.style
        .backgroundImage
    ).toContain("/contact.jpg");
    active[1].focus();
    await Promise.resolve();
    expect(fixture.querySelector("[data-stage-section-image]")).toBeNull();
    if (last) {
      close?.();
      expect(company.style.backgroundImage).toBe("");
    }
    stack.remove();
    dialog.remove();
  };
  try {
    await checkOpening(false);
    await checkOpening(true);
  } finally {
    close?.();
    fixture.remove();
  }
});
