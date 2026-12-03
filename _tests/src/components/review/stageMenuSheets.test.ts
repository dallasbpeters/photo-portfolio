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

it("selects a section on the animated cover and keeps it there until another section is selected", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  host.innerHTML =
    '<header><button class="stm-trigger" aria-expanded="true" aria-controls="stage-nav"></button></header><div class="stm-layer"><div aria-hidden="true" class="cover"></div><div role="dialog" id="stage-nav"><a class="stm-link" href="#one">One</a><a class="stm-link" href="#two">Two</a></div></div>';
  const trigger = host.querySelector("button");
  const cover = host.querySelector(".cover");
  const header = host.querySelector("header");
  if (!(trigger && cover && header)) {
    throw new Error("Missing stage fixture");
  }
  const items = host.querySelectorAll<HTMLAnchorElement>("a");
  const clean = observeStageMenuSheets(header, [{}, {}], false, {
    front: "",
    items: ["<article>First body</article>", "<article>Second body</article>"],
  });
  try {
    for (const [index, link] of items.entries()) {
      const click = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      link.dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(cover.querySelector("article")?.textContent).toBe(
        index === 0 ? "First body" : "Second body"
      );
      expect(link.getAttribute("aria-current")).toBe("true");
      expect(cover.getAttribute("aria-hidden")).toBeNull();
      expect(host.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
      expect(document.querySelector("dialog[open]")).toBeNull();
    }
    items[0].dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    expect(cover.textContent).toBe("Second body");
    trigger.setAttribute("aria-expanded", "false");
    await Promise.resolve();
    expect(cover.textContent).toBe("");
    expect(cover.getAttribute("aria-hidden")).toBe("true");
    expect(host.querySelector('[aria-current="true"]')).toBeNull();
  } finally {
    clean?.();
    host.remove();
  }
});
