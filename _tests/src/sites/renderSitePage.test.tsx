import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import type { PageRoute } from "../../../config/pageRoute.js";
import { runPageInteractions } from "../../../src/components/review/pageInteractions";
import { runSiteStates } from "../../../src/components/review/siteStates";
import { collectCss } from "../../../src/sites/collectCss";
import {
  layoutMarkup,
  renderSitePage,
} from "../../../src/sites/renderSitePage";
import { siteDocument } from "../../../src/sites/siteDocument";

const sitePage = (): PageDesign & { route: PageRoute } => {
  const heading = { ...createConceptElement("text"), text: "Studio <b>" };
  const button = { ...createConceptElement("button"), text: "Contact" };
  return {
    boxes: {
      [heading.id]: { height: 80, width: 720, x: 360, y: 40 },
      [button.id]: { height: 48, width: 160, x: 1200, y: 200 },
    },
    breakpoints: { phone: { boxes: {}, height: 700, hidden: [button.id] } },
    concept: {
      ...createConcept(),
      background: "#102030",
      elements: [heading, button],
    },
    height: 900,
    kitId: null,
    links: { [button.id]: { kind: "page", slug: "contact" } },
    route: {
      description: "A studio & its work",
      home: true,
      slug: "home",
      title: "Home",
    },
    version: 1,
    width: 1440,
  };
};

it("writes a page as one HTML file with all three layouts and its links", async () => {
  const html = await renderSitePage(sitePage(), {
    pageHref: (slug) => `${slug}.html`,
    siteName: "Studio",
  });
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.title).toBe("Home · Studio");
  expect(
    doc.querySelector('meta[name="description"]')?.getAttribute("content")
  ).toBe("A studio & its work");
  const widths = [...doc.querySelectorAll(".page-design__sheet")].map((s) =>
    s.getAttribute("data-page-width")
  );
  expect(widths).toEqual(["1440", "768", "390"]);
  const desktop = doc.querySelector(".site-layout--desktop");
  expect(desktop?.querySelector("a")?.getAttribute("href")).toBe(
    "contact.html"
  );
  expect(desktop?.textContent).toContain("Studio <b>");
  // Hidden on the phone layout, so no link there.
  expect(doc.querySelector(".site-layout--phone a")).toBeNull();
  expect(
    doc
      .querySelector(".site-layout--phone .page-design__sheet")
      ?.getAttribute("data-page-height")
  ).toBe("700");
  // The page's own rules come along, and no script from the app does.
  const style = doc.querySelector("style")?.textContent ?? "";
  expect(style).toContain(".page-design__sheet");
  expect(doc.querySelectorAll("script")).toHaveLength(1);
});

it("keeps only the rules the drawn page matches", () => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    [
      ":root { --ink: #111; }",
      ".used { color: red; }",
      ".used:hover { color: blue; }",
      ".unused { color: green; }",
      "@media (min-width: 10px) { .used { padding: 2px; } .unused { padding: 4px; } }",
      "@keyframes spin { to { rotate: 1turn; } }",
      "@keyframes idle { to { opacity: 0; } }",
      ".used { animation: spin 1s; }",
    ].join("\n")
  );
  const root = document.createElement("div");
  root.innerHTML = '<span class="used">x</span>';
  document.body.append(root);
  document.adoptedStyleSheets = [sheet];
  try {
    const { css } = collectCss(root, [sheet]);
    expect(css).toContain("--ink");
    expect(css).toContain(".used:hover");
    expect(css).toContain("@media (min-width: 10px)");
    expect(css).toContain("@keyframes spin");
    expect(css).not.toContain(".unused");
    expect(css).not.toContain("idle");
  } finally {
    document.adoptedStyleSheets = [];
    root.remove();
  }
});

it("escapes page text in the head", () => {
  const html = siteDocument({
    background: "#fff",
    css: "",
    layouts: [],
    route: {
      description: '"><script>x</script>',
      home: false,
      slug: "a",
      title: "</title><script>",
    },
    siteName: "",
    stylesheets: [],
  });
  expect(html).not.toContain("<script>x");
  expect(html).not.toContain("</title><script>");
});

it("draws every variant of a component and plays its triggers on the page", async () => {
  const variants = ["Default", "Hover", "Pressed"].map((name) => ({
    ...createConceptElement("text"),
    stateName: name,
    text: name,
  }));
  const states = createConceptElement("group");
  states.group = {
    elements: variants,
    stateful: true,
    triggers: [
      { from: 0, on: "hover", to: 1 },
      { duration: 0, from: 1, on: "press", to: 2 },
    ],
  };
  const page = sitePage();
  page.concept.elements = [states];
  page.boxes = { [states.id]: { height: 60, width: 200, x: 40, y: 40 } };
  page.breakpoints = undefined;
  page.links = undefined;
  const html = await renderSitePage(page, {
    pageHref: (slug) => `${slug}.html`,
    siteName: "Studio",
  });
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.querySelectorAll("script")).toHaveLength(2);
  const host = document.createElement("div");
  host.innerHTML = doc.querySelector(".site-layout--desktop")?.innerHTML ?? "";
  document.body.append(host);
  try {
    const shown = () =>
      [...host.querySelectorAll<HTMLElement>("[data-state-index]")]
        .filter((el) => !el.hidden)
        .map((el) => el.textContent);
    expect(shown()).toEqual(["Default"]);
    runSiteStates(host, 200);
    const component = host.querySelector("[data-states]");
    const fire = (type: string) =>
      component?.dispatchEvent(new PointerEvent(type, { bubbles: true }));
    fire("pointerenter");
    expect(shown()).toEqual(["Hover"]);
    fire("pointerdown");
    expect(shown()).toEqual(["Pressed"]);
    fire("pointerup");
    expect(shown()).toEqual(["Hover"]);
    fire("pointerdown");
    fire("pointerleave");
    expect(shown()).toEqual(["Default"]);
  } finally {
    host.remove();
  }
});

it("plays a page's interactions: a click moves another component, hover shows a layer", async () => {
  const variants = ["Closed", "Open"].map((name) => ({
    ...createConceptElement("text"),
    stateName: name,
    text: name,
  }));
  const menu = createConceptElement("group");
  menu.group = { elements: variants, stateful: true };
  const button = { ...createConceptElement("button"), text: "Menu" };
  const tip = { ...createConceptElement("text"), text: "Tip" };
  const page = sitePage();
  page.concept.elements = [button, menu, tip];
  page.boxes = {
    [button.id]: { height: 40, width: 120, x: 40, y: 40 },
    [menu.id]: { height: 60, width: 200, x: 40, y: 100 },
    [tip.id]: { height: 30, width: 120, x: 300, y: 40 },
  };
  page.breakpoints = undefined;
  page.links = undefined;
  page.interactions = {
    hidden: [tip.id],
    rules: [
      {
        action: "next",
        id: "a",
        on: "click",
        source: button.id,
        target: menu.id,
      },
      {
        action: "show",
        id: "b",
        on: "hover",
        source: button.id,
        target: tip.id,
      },
    ],
  };
  const html = await renderSitePage(page, {
    pageHref: (slug) => `${slug}.html`,
    siteName: "Studio",
  });
  const doc = new DOMParser().parseFromString(html, "text/html");
  // Fit, states, interactions.
  expect(doc.querySelectorAll("script")).toHaveLength(3);
  expect(doc.querySelector("style")?.textContent).toContain("data-ix-hidden");
  const host = document.createElement("div");
  host.innerHTML = doc.querySelector(".site-layout--desktop")?.innerHTML ?? "";
  document.body.append(host);
  try {
    runSiteStates(host, 200);
    const stop = runPageInteractions(host, page.interactions, window);
    const layer = (id: string) =>
      host.querySelector<HTMLElement>(`[data-page-layer="${id}"]`);
    const shown = () =>
      [...host.querySelectorAll<HTMLElement>("[data-state-index]")]
        .filter((el) => !el.hidden)
        .map((el) => el.textContent);
    expect(shown()).toEqual(["Closed"]);
    expect(layer(tip.id)?.hasAttribute("data-ix-hidden")).toBe(true);
    layer(button.id)?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(shown()).toEqual(["Open"]);
    layer(button.id)?.dispatchEvent(new PointerEvent("pointerenter"));
    expect(layer(tip.id)?.hasAttribute("data-ix-hidden")).toBe(false);
    layer(button.id)?.dispatchEvent(new PointerEvent("pointerleave"));
    expect(layer(tip.id)?.hasAttribute("data-ix-hidden")).toBe(true);
    stop();
    expect(layer(tip.id)?.hasAttribute("data-ix-hidden")).toBe(false);
  } finally {
    host.remove();
  }
});

it("publishes a navbar whose links each link, hover and scroll", async () => {
  const link = (id: string, text: string) => ({
    ...createConceptElement("text"),
    hover: { color: "#ff0000" },
    id,
    text,
  });
  const base = createConceptElement("group");
  const nav = {
    ...base,
    group: {
      ...base.group,
      elements: [
        link("home", "Home"),
        link("work", "Work"),
        link("contact", "Contact"),
      ],
      layout: "row" as const,
    },
    id: "nav",
  };
  const section = { ...createConceptElement("text"), id: "section" };
  const page: PageDesign & { route: PageRoute } = {
    ...sitePage(),
    boxes: {
      nav: { height: 60, width: 600, x: 24, y: 24 },
      section: { height: 80, width: 600, x: 24, y: 600 },
    },
    breakpoints: undefined,
    concept: { ...createConcept(), elements: [nav, section] },
    interactions: {
      rules: [
        {
          action: "scrollTo",
          id: "a",
          on: "click",
          source: "contact",
          target: "section",
        },
      ],
    },
    links: { work: { kind: "page", slug: "work" } },
  };
  const html = await renderSitePage(page, {
    pageHref: (slug) => `${slug}.html`,
    siteName: "Studio",
  });
  const doc = new DOMParser().parseFromString(html, "text/html");
  const desktop = doc.querySelector(".site-layout--desktop");
  // Work links on its own; Contact carries its id for its click.
  expect(
    desktop?.querySelector('[data-page-layer="work"] a')?.getAttribute("href")
  ).toBe("work.html");
  expect(desktop?.querySelector('[data-page-layer="home"]')).toBeNull();
  // Each keeps its hover color.
  expect(desktop?.querySelectorAll("[data-hover-ink]")).toHaveLength(3);
  const host = document.createElement("div");
  host.innerHTML = desktop?.innerHTML ?? "";
  document.body.append(host);
  try {
    const stop = runPageInteractions(
      host,
      page.interactions ?? { rules: [] },
      window
    );
    const target = host.querySelector<HTMLElement>(
      '[data-page-layer="section"]'
    );
    let scrolled = false;
    if (target) {
      target.scrollIntoView = () => {
        scrolled = true;
      };
    }
    host
      .querySelector('[data-page-layer="contact"]')
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(scrolled).toBe(true);
    stop();
  } finally {
    host.remove();
  }
});

it("publishes a phone's own type size, leaving desktop's", () => {
  const page = sitePage();
  const [heading] = page.concept.elements;
  const id = heading?.id ?? "";
  const styled = {
    ...page,
    breakpoints: {
      phone: {
        boxes: {},
        height: 700,
        hidden: [],
        styles: { [id]: { fontSize: 13 } },
      },
    },
  };
  const options = { pageHref: (slug: string) => `/${slug}` };
  expect(layoutMarkup(styled, "phone", options)).toContain("font-size:13px");
  expect(layoutMarkup(styled, "desktop", options)).not.toContain(
    "font-size:13px"
  );
});

it("clips a layer hanging off the page, with no sideways scroll", async () => {
  const base = sitePage();
  const [heading] = base.concept.elements;
  const html = await renderSitePage(
    {
      ...base,
      boxes: {
        ...base.boxes,
        [heading?.id ?? ""]: { height: 80, width: 720, x: 1100, y: -20 },
      },
    },
    { pageHref: (slug) => `${slug}.html`, siteName: "Studio" }
  );
  const frame = document.createElement("iframe");
  frame.style.width = "1440px";
  frame.style.height = "900px";
  frame.srcdoc = html;
  document.body.append(frame);
  await new Promise((resolve) => frame.addEventListener("load", resolve));
  const doc = frame.contentDocument as Document;
  const sheet = doc.querySelector(".site-layout--desktop .page-design__sheet");
  expect(getComputedStyle(sheet as Element).overflow).toBe("hidden");
  expect(doc.documentElement.scrollWidth).toBeLessThanOrEqual(
    doc.documentElement.clientWidth
  );
  frame.remove();
});

it("plays Stage Menu in the isolated page with its actual content at every breakpoint", async () => {
  const page = sitePage();
  const nav = createConceptElement("framer");
  nav.framer = {
    name: "Renamed navigation",
    props: { links: [{ label: "Contact" }] },
    scope: "layer", // Previously saved by the playback context selector.
    url: "https://framer.com/m/StageMenu-CrlsA4.js@version",
  };
  page.concept.elements.push(nav);
  const opts = {
    pageHref: (slug: string) => `${slug}.html`,
    siteName: "Studio",
  };
  const parser = new DOMParser();
  const html = await renderSitePage(page, opts);
  const shell = parser.parseFromString(html, "text/html");
  const frame = shell.querySelector("iframe");
  expect(frame?.getAttribute("sandbox")?.split(" ")).not.toContain(
    "allow-same-origin"
  );
  const site = parser.parseFromString(
    frame?.getAttribute("srcdoc") ?? "",
    "text/html"
  );
  expect(site.querySelectorAll("#main [data-framer-module]")).toHaveLength(3);
  expect(
    site.querySelector("#main .site-layout--desktop")?.textContent
  ).toContain("Studio <b>");
  const module = site.querySelector("[data-framer-module]");
  expect(
    JSON.parse(module?.getAttribute("data-framer-module") ?? "null")
  ).toEqual({ props: nav.framer.props, stageMenu: true, url: nav.framer.url });
  expect(site.querySelector("iframe")).toBeNull();
  const inline = parser.parseFromString(
    await renderSitePage(page, { ...opts, inlinePreview: true }),
    "text/html"
  );
  expect(inline.querySelectorAll("#main [data-framer-module]")).toHaveLength(1);
  expect(inline.querySelector("base")).toBeNull();
});

it("renders each section destination just once with editable text above its shader", async () => {
  const page = sitePage();
  page.sections = [
    {
      anchor: "mission",
      body: "The mission text.",
      eyebrow: "Company",
      heading: "Our mission",
      headingFont: { fontSize: 48 },
      href: "mailto:founder@example.com",
      id: "item",
      linkLabel: "Email",
      placement: "section",
      shader: {
        id: "stock-Grain",
        layers: [{ id: "grain", name: "Grain", props: {} }],
        name: "Grain",
      },
    },
  ];
  const html = await renderSitePage(page, {
    pageHref: (s) => s,
    quickPreview: true,
    siteName: "",
  });
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.querySelectorAll("#mission")).toHaveLength(1);
  expect(
    doc.querySelector("#mission iframe")?.getAttribute("srcdoc")
  ).toContain("Grain");
  expect(doc.querySelector<HTMLElement>("#mission h2")?.style.fontSize).toBe(
    "min(48px, 14cqi)"
  );
  expect(doc.querySelector("#mission .site-section__body")?.textContent).toBe(
    "The mission text."
  );
});

it("keeps a standalone shader's caption and font in browser preview", async () => {
  const page = sitePage();
  const layer = createConceptElement("shader");
  layer.shader = {
    id: "plasma",
    layers: [{ id: "source", name: "Plasma", props: {} }],
    name: "Plasma",
  };
  layer.sectionText = "From evidence to action";
  layer.sectionFont = { color: "#ffffff", fontSize: 32 };
  page.concept.elements = [layer];
  const doc = new DOMParser().parseFromString(
    await renderSitePage(page, {
      pageHref: (s) => s,
      quickPreview: true,
      siteName: "",
    }),
    "text/html"
  );
  const block = doc.querySelector(".site-layout--desktop .site-shader-layer");
  expect(block?.querySelector("iframe")?.getAttribute("srcdoc")).toContain(
    "Plasma"
  );
  const copy = block?.querySelector<HTMLElement>("p");
  expect(copy?.textContent).toBe(layer.sectionText);
  expect(copy?.style.fontSize).toBe("32px");
});

it("keeps the opening title and every section's body inside the Framer component", async () => {
  const page = sitePage();
  const component = createConceptElement("framer");
  const shader = {
    id: "clouds",
    layers: [{ id: "base", name: "Plasma", props: {} }],
    name: "Clouds",
  };
  component.framer = {
    name: "Stage Menu",
    props: {
      frontCard: {
        sectionShader: shader,
        sectionText: "Opening copy",
        sectionTitle: "Opening title",
      },
      links: [
        {
          label: "Company",
          sectionText: "Company copy",
          sectionTitle: "Mission",
        },
        {
          label: "Tools",
          sectionShader: shader,
          sectionShaderOpacity: 25,
          sectionText: "Product copy",
          sectionTitle: "Pretext",
        },
      ],
    },
    url: "https://framer.com/m/StageMenu-CrlsA4.js@version",
  };
  page.concept.elements = [component];
  const html = await renderSitePage(page, {
    inlinePreview: true,
    pageHref: (s) => s,
    siteName: "",
  });
  const doc = new DOMParser().parseFromString(html, "text/html");
  const payload = JSON.parse(
    doc
      .querySelector("[data-framer-module]")
      ?.getAttribute("data-framer-module") ?? "null"
  );
  const cardShader = (card: string) =>
    new DOMParser().parseFromString(card, "text/html").querySelector("iframe")
      ?.style.opacity;
  expect(cardShader(payload.cards.front)).toBe("1");
  expect(cardShader(payload.cards.items[1])).toBe("0.25");
  expect(payload.cards.front).toContain("Opening copy");
  expect(payload.cards.items[0]).toContain("Company copy");
  expect(payload.cards.items[1]).toContain("Product copy");
  expect(doc.querySelector(".site-section")).toBeNull();
});
