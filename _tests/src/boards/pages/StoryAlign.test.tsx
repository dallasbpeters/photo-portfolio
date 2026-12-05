import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { defaultStory } from "../../../../config/pageStory.js";
import { PageView } from "../../../../src/boards/pages/pageView";
import { StorySection } from "../../../../src/boards/pages/StorySection";

it("aligns each chapter's words as the chapter says, whatever the fonts say", () => {
  const story = defaultStory();
  story.chapters[0] = {
    ...story.chapters[0],
    align: "start",
    body: "Body words",
    heading: "Left heading",
  };
  story.chapters[1] = {
    ...story.chapters[1],
    align: "end",
    body: "Other words",
    heading: "Right heading",
  };
  const [section] = cleanPageSections([
    {
      anchor: "story",
      // Fonts set for every section, centred.
      bodyFont: { fontSize: 20, textAlign: "center" },
      headingFont: { fontSize: "3rem", textAlign: "center" },
      id: "s",
      placement: "story",
      story,
    },
  ]);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<StorySection heading="h2" section={section} />));
  const align = (text: string) =>
    getComputedStyle(
      [...host.querySelectorAll<HTMLElement>("h2, p")].find(
        (el) => el.textContent === text
      ) as HTMLElement
    ).textAlign;
  expect(align("Left heading")).toBe("left");
  expect(align("Body words")).toBe("left");
  expect(align("Right heading")).toBe("right");
  expect(align("Other words")).toBe("right");
  act(() => root.unmount());
  host.remove();
});

it("lines a chapter up its phone way on a narrow page, its own way on desktop", () => {
  const story = defaultStory();
  story.chapters[0] = {
    ...story.chapters[0],
    align: "center",
    alignAt: { phone: "start" },
    body: "Words here",
    heading: "Mission",
    valign: "center",
    valignAt: { phone: "start" },
  };
  const [section] = cleanPageSections([
    { anchor: "story", id: "s", placement: "story", story },
  ]);
  // Kept when saved.
  expect(section.story?.chapters[0]?.alignAt).toEqual({ phone: "start" });
  const at = (width: number) => {
    const host = document.createElement("div");
    host.style.width = `${width}px`;
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(<StorySection heading="h2" section={section} />));
    const heading = [...host.querySelectorAll<HTMLElement>("h2")].find(
      (el) => el.textContent === "Mission"
    ) as HTMLElement;
    const align = getComputedStyle(heading).textAlign;
    act(() => root.unmount());
    host.remove();
    return align;
  };
  expect(at(1200)).toBe("center");
  expect(at(390)).toBe("left");
});

it("draws the builder's chosen view, whatever width the shrunk page has", () => {
  const story = defaultStory();
  story.chapters[0] = {
    ...story.chapters[0],
    align: "center",
    alignAt: { phone: "start" },
    heading: "Mission",
  };
  const [section] = cleanPageSections([
    { anchor: "story", id: "s", placement: "story", story },
  ]);
  const at = (view: "desktop" | "phone") => {
    const host = document.createElement("div");
    // The builder's desktop page drawn at its zoom: under tablet's width.
    host.style.width = "810px";
    document.body.append(host);
    const root = createRoot(host);
    act(() =>
      root.render(
        <PageView.Provider value={view}>
          <StorySection heading="h2" section={section} />
        </PageView.Provider>
      )
    );
    const heading = [...host.querySelectorAll<HTMLElement>("h2")].find(
      (el) => el.textContent === "Mission"
    ) as HTMLElement;
    const align = getComputedStyle(heading).textAlign;
    act(() => root.unmount());
    host.remove();
    return align;
  };
  expect(at("desktop")).toBe("center");
  expect(at("phone")).toBe("left");
});

it("moves a chapter's cards as blocks; the words in them keep their own way", () => {
  const story = defaultStory();
  story.chapters[0] = {
    ...story.chapters[0],
    align: "center",
    heading: "Mission",
    slot: {
      elements: [
        { id: "card", kind: "card", text: "Card title\nCard body words" },
      ],
    },
  } as (typeof story.chapters)[0];
  const [section] = cleanPageSections([
    { anchor: "story", id: "s", placement: "story", story },
  ]);
  const host = document.createElement("div");
  host.style.width = "1200px";
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<StorySection heading="h2" section={section} />));
  const body = [...host.querySelectorAll<HTMLElement>("p")].find(
    (el) => el.textContent === "Card body words"
  ) as HTMLElement;
  expect(body).toBeTruthy();
  expect(getComputedStyle(body).textAlign).toBe("start");
  act(() => root.unmount());
  host.remove();
});

it("sets a chapter's painted body words in Font 2, as everywhere else", () => {
  const story = defaultStory();
  story.chapters[0] = {
    ...story.chapters[0],
    body: "Between research and decisions",
    bodyWords: [
      {
        face: { fontFamily: "brand", fontRef: "g:Caveat" },
        italic: true,
        word: 1,
      },
    ],
    heading: "Mission",
  } as (typeof story.chapters)[0];
  const [section] = cleanPageSections([
    { anchor: "story", id: "s", placement: "story", story },
  ]);
  expect(section.story?.chapters[0]?.bodyWords?.[0]).toMatchObject({
    italic: true,
    word: 1,
  });
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<StorySection heading="h2" section={section} />));
  const word = host.querySelector<HTMLElement>('[data-word="1"]');
  expect(word?.textContent).toBe("research");
  expect(word?.style.fontFamily).toContain("Caveat");
  expect(word?.style.fontStyle).toBe("italic");
  expect(
    host.querySelector('link[href*="fonts.googleapis.com"][href*="Caveat"]')
  ).toBeTruthy();
  act(() => root.unmount());
  host.remove();
});
