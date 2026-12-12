import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import {
  componentPropOptionsForKind,
  styleElement,
} from "../../../../config/conceptStyle.js";
import { withTextOwn } from "../../../../config/conceptTextStyle.js";
import { BODY_WORDS, textWords } from "../../../../config/conceptWords.js";
import {
  cleanElement,
  type ReviewConceptElement,
} from "../../../../config/reviewConcept.js";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

/** Font 2 is off until asked for: switch it on wherever it is offered. */
const secondFont = () =>
  act(() => {
    for (const toggle of document.querySelectorAll<HTMLInputElement>(
      '[aria-label="Second font for some words"]:not(:checked)'
    )) {
      toggle.click();
    }
  });

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  host.style.width = "520px";
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const rgb = (hex: string) => {
  const probe = document.createElement("i");
  probe.style.color = hex;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
};

const words = (patch: Partial<ReviewConceptElement> = {}) =>
  cleanElement({
    ...createConceptElement("text"),
    text: "Where scientific knowledge",
    ...patch,
  });

it("numbers a text's words and keeps only well-formed word styles", () => {
  expect(
    textWords("Where  scientific\nknowledge")
      .filter((p) => !p.space)
      .map((p) => [p.word, p.text])
  ).toEqual([
    [0, "Where"],
    [1, "scientific"],
    [2, "knowledge"],
  ]);
  const kept = words({
    wordStyles: [
      { color: "#aa2200", fontWeight: 700, word: 1 },
      { fontWeight: 650, word: 2 },
      { color: "nope", word: 0 },
      { italic: true, word: -1 },
    ] as never,
  });
  expect(kept.wordStyles).toEqual([
    { color: "#aa2200", fontWeight: 700, word: 1 },
  ]);
});

it("draws a styled word in its own type, the rest as the text", () => {
  act(() =>
    root.render(
      <ReviewConceptElementView
        element={words({
          color: "#333333",
          fontWeight: 400,
          wordStyles: [
            { color: "#aa2200", fontWeight: 700, italic: true, word: 1 },
          ],
        })}
      />
    )
  );
  const word = host.querySelector<HTMLElement>('[data-word="1"]');
  expect(word?.textContent).toBe("scientific");
  const look = getComputedStyle(word as HTMLElement);
  expect(look.color).toBe(rgb("#aa2200"));
  expect(Number(look.fontWeight)).toBe(700);
  expect(look.fontStyle).toBe("italic");
  expect(host.textContent).toBe("Where scientific knowledge");
  expect(host.querySelectorAll("[data-word]")).toHaveLength(1);
});

it("lets a kit component's copies change its text's word styles", () => {
  expect(componentPropOptionsForKind("text")).toContain("wordStyles");
});

let latest: ReviewConceptElement | null = null;

function Harness() {
  const [card, setCard] = useState<ReviewConceptElement>(() => ({
    ...createConceptElement("card"),
    slots: { body: { elements: [words({ id: "copy" })] } },
  }));
  latest = card;
  return (
    <>
      <ReviewConceptElementFields
        element={card}
        onChange={(patch) => setCard((c) => ({ ...c, ...patch }))}
        onDuplicate={() => undefined}
        onRemove={() => undefined}
        showAllProps
      />
      <ReviewConceptElementView element={card} />
    </>
  );
}

it("styles a word of a text nested in a card, and the card draws it", async () => {
  act(() => root.render(<Harness />));
  const child = host.querySelector<HTMLElement>('section[aria-label="text"]');
  if (!child) {
    throw new Error("No nested text");
  }
  if (!child.querySelector(".word-styles")) {
    await userEvent.click(
      child.querySelector("header button") as HTMLButtonElement
    );
  }
  // Font 2 first: weight 800.
  await secondFont();
  const weight = child.querySelector<HTMLElement>(
    '[aria-label="Font 2 weight"]'
  );
  await userEvent.click(weight as HTMLElement);
  const option = await vi.waitFor(() => {
    const match = [
      ...document.querySelectorAll<HTMLElement>('[role="option"]'),
    ].find((o) => o.textContent === "800");
    if (!match) {
      throw new Error("No 800 option");
    }
    return match;
  });
  await userEvent.click(option);
  // Then paint "scientific" with it.
  const chip = [
    ...child.querySelectorAll<HTMLButtonElement>(".word-styles__word"),
  ].find((b) => b.textContent === "scientific");
  await userEvent.click(chip as HTMLButtonElement);
  expect(latest?.slots?.body?.elements[0]?.wordStyles).toEqual([
    { fontWeight: 800, word: 1 },
  ]);
  const drawn = host.querySelector<HTMLElement>('article [data-word="1"]');
  expect(drawn?.textContent).toBe("scientific");
  expect(Number(getComputedStyle(drawn as HTMLElement).fontWeight)).toBe(800);
});

const headline = {
  id: "text-headline",
  kind: "text" as const,
  look: {
    fontFamily: "serif" as const,
    fontSize: 30,
    fontWeight: 700 as const,
    lineHeight: 1.1,
    wordStyles: [{ color: "#aa2200", italic: true, word: 0 }],
  },
  name: "Headline",
};

it("sets a component's words in the kit Text component it picks", () => {
  const buttonStyle = {
    id: "button-cta",
    kind: "button" as const,
    look: { background: "#000000", textStyleId: "text-headline" },
    name: "CTA",
    overridableProps: ["text" as const, "wordStyles" as const],
  };
  const button = cleanElement({
    ...createConceptElement("button"),
    fontSize: 14,
    styleId: "button-cta",
    text: "Book a call",
  });
  const styled = styleElement(button, [headline, buttonStyle] as never);
  expect(styled).toMatchObject({
    fontFamily: "serif",
    fontSize: 30,
    fontWeight: 700,
    lineHeight: 1.1,
    textStyleId: "text-headline",
    wordStyles: [{ color: "#aa2200", italic: true, word: 0 }],
  });
  // The button draws its first word in the Text component's word style.
  act(() => root.render(<ReviewConceptElementView element={styled} />));
  const word = host.querySelector<HTMLElement>('button [data-word="0"]');
  expect(word?.textContent).toBe("Book");
  expect(getComputedStyle(word as HTMLElement).fontStyle).toBe("italic");
  // A copy's own word styles win over the Text component's.
  const own = styleElement(
    {
      ...button,
      overrides: ["wordStyles"],
      wordStyles: [{ fontWeight: 900, word: 2 }],
    },
    [headline, buttonStyle] as never
  );
  expect(own.wordStyles).toEqual([{ fontWeight: 900, word: 2 }]);
});

it("shows a button's word chips on every copy: its painted words are its own", async () => {
  const exposed = {
    id: "button-a",
    kind: "button" as const,
    look: {},
    name: "A",
    overridableProps: ["text" as const, "wordStyles" as const],
  };
  const closed = {
    ...exposed,
    id: "button-b",
    overridableProps: ["text" as const],
  };
  const draw = (styleId: string) =>
    act(() =>
      root.render(
        <ReviewConceptElementFields
          element={cleanElement({
            ...createConceptElement("button"),
            styleId,
            text: "Book a call",
          })}
          initiallyOpen
          onChange={() => undefined}
          styles={[exposed, closed] as never}
        />
      )
    );
  draw("button-a");
  await secondFont();
  expect(host.querySelectorAll(".word-styles__word")).toHaveLength(3);
  draw("button-b");
  await secondFont();
  expect(host.querySelectorAll(".word-styles__word")).toHaveLength(3);
});

it("sets the space after a styled word in that word's type, not the text's", () => {
  act(() =>
    root.render(
      <ReviewConceptElementView
        element={words({
          fontFamily: "serif",
          fontSize: 40,
          wordStyles: [
            { face: { fontFamily: "mono" }, word: 0 },
            { face: { fontFamily: "mono" }, word: 1 },
          ],
        })}
      />
    )
  );
  const first = host.querySelector<HTMLElement>('[data-word="0"]');
  const gap = first?.nextElementSibling as HTMLElement | null;
  // The space between two mono words is a mono space.
  expect(gap?.textContent).toBe(" ");
  expect(getComputedStyle(gap as HTMLElement).fontFamily).toBe(
    getComputedStyle(first as HTMLElement).fontFamily
  );
  expect(host.textContent).toBe("Where scientific knowledge");
});

it("keeps a card's title word styles on its title, however short the title", () => {
  const card = cleanElement({
    ...createConceptElement("card"),
    // A copy whose title is shorter than the kit's: word 4 is not in it.
    text: "Landing Page\nText here for the body",
    wordStyles: [
      { italic: true, word: 1 },
      { italic: true, word: 4 },
      { fontWeight: 800, word: BODY_WORDS + 2 },
    ],
  });
  act(() => root.render(<ReviewConceptElementView element={card} />));
  const title = host.querySelector("strong") as HTMLElement;
  const body = host.querySelector("article p") as HTMLElement;
  expect(title.querySelector('[data-word="1"]')?.textContent).toBe("Page");
  // Nothing from the title's styles lands in the body…
  expect(body.querySelectorAll('[data-word="4"]')).toHaveLength(0);
  // …and the body's own style is on its third word.
  const third = body.querySelector<HTMLElement>('[data-word="2"]');
  expect(third?.textContent).toBe("for");
  expect(Number(getComputedStyle(third as HTMLElement).fontWeight)).toBe(800);
});

it("offers the kit's own typefaces for a word, and says when words win over the title", async () => {
  const kit = {
    ...EMPTY_KIT,
    typefaces: [
      {
        name: "Anitold",
        ref: "u:abc123/brand-fonts/anitold.css:Anitold",
        role: "headline",
        weights: [400],
      },
    ],
  };
  act(() =>
    root.render(
      <ReviewConceptElementFields
        brandDoc={kit}
        element={cleanElement({
          ...createConceptElement("card"),
          text: "Landing\nA better way",
          wordStyles: [{ face: { fontFamily: "sans" }, word: 0 }],
        })}
        initiallyOpen
        onChange={() => undefined}
        showAllProps
      />
    )
  );
  expect(host.textContent).toContain("A title word is painted with Font 2");
  const picker = host.querySelector<HTMLElement>(
    '[aria-label="Font 2 typeface"]'
  );
  await userEvent.click(picker as HTMLElement);
  // The one font picker: the kit's typefaces first, with their roles.
  await vi.waitFor(() =>
    expect(
      [...document.querySelectorAll("[data-font-option]")].some((o) =>
        o.textContent?.startsWith("Anitold · headline")
      )
    ).toBe(true)
  );
});

it("keeps a body font picked over the Text component the card follows", () => {
  const cardStyle = {
    id: "card-landing",
    kind: "card" as const,
    look: { textStyleId: "text-headline" },
    name: "Landing",
  };
  const card = cleanElement({
    ...createConceptElement("card"),
    styleId: "card-landing",
    text: "Landing\nLanding",
    textStyleId: "text-headline",
  });
  // Following the Text component: its face.
  expect(styleElement(card, [headline] as never).fontFamily).toBe("serif");
  // A body font picked on the card is its own from then on.
  const picked = {
    ...card,
    ...withTextOwn(card, { fontFamily: "mono", fontId: undefined }),
  };
  expect(picked.textOwn).toEqual(
    expect.arrayContaining(["fontFamily", "fontRef", "fontVar", "fontId"])
  );
  const styled = styleElement(cleanElement(picked), [headline] as never);
  expect(styled.fontFamily).toBe("mono");
  // What it did not set still comes from the Text component.
  expect(styled.fontSize).toBe(30);
  // Picking another Text component starts again.
  expect(withTextOwn(picked, { textStyleId: "other" }).textOwn).toBeUndefined();
  expect(cardStyle.look.textStyleId).toBe("text-headline");
});

it("paints words with Font 2, a Shift-click run, and back with Font 1", async () => {
  let text = words({ text: "one two three four five" });
  const draw = () =>
    act(() =>
      root.render(
        <ReviewConceptElementFields
          element={text}
          initiallyOpen
          onChange={(patch) => {
            text = cleanElement({ ...text, ...patch });
            draw();
          }}
          showAllProps
        />
      )
    );
  draw();
  await secondFont();
  const chip = (word: string) =>
    [...host.querySelectorAll<HTMLButtonElement>(".word-styles__word")].find(
      (b) => b.textContent === word
    ) as HTMLButtonElement;
  const font2 = () => (text.wordStyles ?? []).map((w) => w.word);
  // Font 2 italic, then paint "two" and Shift-click "four": two to four.
  await userEvent.click(
    [...host.querySelectorAll<HTMLElement>(".word-styles__fonts label")].find(
      (l) => l.textContent === "Italic"
    ) as HTMLElement
  );
  await userEvent.click(chip("two"));
  await userEvent.keyboard("{Shift>}");
  await userEvent.click(chip("four"));
  await userEvent.keyboard("{/Shift}");
  expect(font2()).toEqual([1, 2, 3]);
  expect((text.wordStyles ?? []).every((w) => w.italic)).toBe(true);
  // The Font 1 brush paints a word back.
  await userEvent.click(
    [
      ...host.querySelectorAll<HTMLButtonElement>(".word-styles__brush-button"),
    ].find((b) => b.textContent === "Font 1") as HTMLButtonElement
  );
  await userEvent.click(chip("three"));
  expect(font2()).toEqual([1, 3]);
});

it("keeps a word painted before Font 2 is set", async () => {
  let text = words({ text: "one two three" });
  const draw = () =>
    act(() =>
      root.render(
        <ReviewConceptElementFields
          element={text}
          initiallyOpen
          onChange={(patch) => {
            text = cleanElement({ ...text, ...patch });
            draw();
          }}
          showAllProps
        />
      )
    );
  draw();
  await secondFont();
  await userEvent.click(
    [...host.querySelectorAll<HTMLButtonElement>(".word-styles__word")].find(
      (b) => b.textContent === "two"
    ) as HTMLButtonElement
  );
  expect((text.wordStyles ?? []).map((w) => w.word)).toEqual([1]);
});

it("lets a copy change its body typeface once the kit allows Typeface", () => {
  const variant = (overridableProps: string[]) => ({
    id: "landing",
    kind: "card" as const,
    look: { fontFamily: "serif" as const },
    name: "Landing Page",
    overridableProps,
  });
  expect(componentPropOptionsForKind("card")).toContain("fontFamily");
  const copy = cleanElement({
    ...createConceptElement("card"),
    fontFamily: "mono",
    overrides: ["fontFamily", "fontId", "fontRef", "fontVar"],
    styleId: "landing",
    text: "Mission\\nBetween scientific research",
  });
  // Not allowed: the variant's face wins, and the panel says why.
  expect(styleElement(copy, [variant(["text"])] as never).fontFamily).toBe(
    "serif"
  );
  act(() =>
    root.render(
      <ReviewConceptElementFields
        element={copy}
        initiallyOpen
        onChange={() => undefined}
        styles={[variant(["text", "bodySize"])] as never}
      />
    )
  );
  expect(host.textContent).toContain("The body's typeface is set by this");
  expect(host.querySelector('[aria-label="Body typeface"]')).toBeNull();
  // Allowed: the copy's own face, and its picker.
  expect(
    styleElement(copy, [variant(["text", "fontFamily"])] as never).fontFamily
  ).toBe("mono");
  act(() =>
    root.render(
      <ReviewConceptElementFields
        element={copy}
        initiallyOpen
        onChange={() => undefined}
        styles={[variant(["text", "fontFamily"])] as never}
      />
    )
  );
  expect(host.querySelector('[aria-label="Body typeface"]')).not.toBeNull();
});
