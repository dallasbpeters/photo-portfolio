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

it("expands the chosen section from the animated cover with one visible copy and returns Home", async () => {
  const page = document.createElement("main");
  page.className = "page-design__sheet";
  const header = document.createElement("header");
  const toggle = document.createElement("button");
  toggle.className = "stm-trigger";
  toggle.setAttribute("aria-controls", "stage-nav");
  header.append(toggle);
  page.append(header);
  document.body.append(page);
  const open = async () => {
    const stack = document.createElement("div");
    stack.className = "stm-layer";
    stack.innerHTML =
      '<div class="stm-spine"></div><div class="stm-spine"></div>';
    const layer = document.createElement("div");
    layer.className = "stm-layer";
    layer.innerHTML =
      '<div class="cover" aria-hidden="true"></div><div role="dialog" id="stage-nav"><button class="stm-close">Close</button><ul><li><a class="stm-link" href="#one">One</a></li><li><a class="stm-link" href="#two">Two</a></li></ul></div>';
    layer.querySelector("button")?.addEventListener("click", () => {
      toggle.setAttribute("aria-expanded", "false");
      stack.remove();
      layer.remove();
    });
    document.body.append(stack, layer);
    toggle.setAttribute("aria-expanded", "true");
    await Promise.resolve();
    return layer;
  };
  const clean = observeStageMenuSheets(header, [{}, {}], true, {
    front: "<h1>Opening</h1>",
    items: ["<h2>First body</h2>", "<h2>Second body</h2>"],
  });
  const select = async (name: string, title: string) => {
    const layer = await open();
    const link = Array.from(layer.querySelectorAll("a")).find(
      (a) => a.textContent === name
    );
    if (!link) {
      throw new Error("Missing menu item");
    }
    link.focus();
    await Promise.resolve();
    expect(layer.querySelector(".cover")?.textContent).toBe(title);
    expect(document.querySelectorAll(".stm-spine h2")).toHaveLength(0);
    expect(page.querySelector("h1,h2")).toBeNull();
    const event = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    });
    link.dispatchEvent(event);
    await Promise.resolve();
    expect(event.defaultPrevented).toBe(true);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(page.querySelector("[data-stage-front]")?.textContent).toBe(title);
    expect(document.querySelectorAll("h1,h2")).toHaveLength(1);
    expect(document.activeElement?.textContent).toBe(title);
  };
  try {
    await select("One", "First body");
    await select("Two", "Second body");
    await select("Home", "Opening");
  } finally {
    clean?.();
    page.remove();
  }
});

it("lets the opening card scroll when its words run past the page", async () => {
  await import("../../../../src/components/review/stageCard.css");
  const page = document.createElement("div");
  page.className = "page-design__sheet";
  page.style.cssText = "position:relative;width:400px;height:300px";
  const header = document.createElement("header");
  page.append(header);
  document.body.append(page);
  const body = "A long sentence about the work. ".repeat(80);
  const close = observeStageMenuSheets(header, [], true, {
    front: `<article class="stage-card-content"><div class="stage-card-copy"><h1>Opening</h1><p>${body}</p></div></article>`,
    items: [],
  });
  const card = page.querySelector<HTMLElement>("[data-stage-front]");
  expect(card).not.toBeNull();
  const style = getComputedStyle(card as HTMLElement);
  expect(style.overflowY).toBe("auto");
  expect(style.pointerEvents).not.toBe("none");
  expect((card as HTMLElement).scrollHeight).toBeGreaterThan(
    (card as HTMLElement).clientHeight
  );
  close?.();
  page.remove();
});
