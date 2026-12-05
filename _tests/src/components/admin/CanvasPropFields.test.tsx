import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import type { TextStyle } from "../../../../config/textStyle.js";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const label = {
  body: "Buy now",
  config: null,
  fontSize: 16,
  height: 40,
  imageUrl: null,
  kind: "text" as const,
  lid: "label",
  textStyle: { color: "#111111" } as TextStyle,
  thumbUrl: null,
  width: 160,
  x: 0,
  y: 0,
};

/** A canvas component with a Label and an Ink property, in a card's body. */
const cta: ReviewConceptElement = {
  ...createConceptElement("canvas"),
  canvasComponent: {
    height: 40,
    id: "cta",
    kitId: "kit",
    layers: [label],
    name: "Cta",
    placement: {},
    props: [
      {
        field: "body",
        id: "p-label",
        lid: "label",
        name: "Label",
        overridable: true,
        type: "text",
      },
      {
        field: "color",
        id: "p-ink",
        lid: "label",
        name: "Ink",
        overridable: true,
        type: "color",
      },
    ],
    updatedAt: "",
    width: 160,
  },
  id: "cta-layer",
  text: "Cta",
};

let latest: ReviewConceptElement | null = null;

function Harness() {
  const [card, setCard] = useState<ReviewConceptElement>(() => ({
    ...createConceptElement("card"),
    slots: { body: { elements: [cta] } },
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

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  host.style.width = "520px";
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<Harness />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("shows a canvas component's properties where it sits in a card's slot", async () => {
  const child = host.querySelector(
    'section[aria-label="canvas component"]'
  ) as HTMLElement;
  expect(child).toBeTruthy();
  // Folded in the slot at first: open it.
  if (!child.querySelector('[aria-label="Label"]')) {
    await userEvent.click(
      child.querySelector("header button") as HTMLButtonElement
    );
  }
  expect(child.textContent).toContain("Component properties");
  expect(child.querySelector('[aria-label="Ink"]')).toBeTruthy();
  const field = child.querySelector('[aria-label="Label"]') as HTMLInputElement;
  expect(field.value).toBe("Buy now");
  await userEvent.fill(field, "Sale");
  const saved = latest?.slots?.body?.elements[0]?.canvasComponent;
  expect(saved?.layers[0]).toMatchObject({ body: "Sale" });
  // The card draws the component with the new value.
  const drawn = host.querySelector("article") as HTMLElement;
  await expect.poll(() => drawn.textContent).toContain("Sale");
});

it("adds a Framer component to a card's slot and loads the link pasted", async () => {
  const add = host.querySelector<HTMLElement>(
    '[aria-label="Add to in the body"]'
  );
  if (!add) {
    throw new Error("No body picker");
  }
  await userEvent.click(add);
  const option = await vi.waitFor(() => {
    const match = [
      ...document.querySelectorAll<HTMLElement>('[role="option"]'),
    ].find((item) => item.textContent === "Framer component");
    if (!match) {
      throw new Error("No Framer option");
    }
    return match;
  });
  await userEvent.click(option);
  expect(latest?.slots?.body?.elements.at(-1)?.kind).toBe("framer");
  const child = await vi.waitFor(() => {
    const found = host.querySelector<HTMLElement>(
      'section[aria-label="framer component"]'
    );
    if (!found) {
      throw new Error("No Framer section");
    }
    return found;
  });
  if (!child.querySelector('[aria-label="Component link"]')) {
    await userEvent.click(
      child.querySelector("header button") as HTMLButtonElement
    );
  }
  const link = child.querySelector(
    '[aria-label="Component link"]'
  ) as HTMLInputElement;
  await userEvent.fill(link, "https://framer.com/m/Arc-1oMe.js@abc");
  const added = latest?.slots?.body?.elements.at(-1);
  expect(added?.framer?.url).toContain("framer.com/m/Arc-1oMe");
  expect(added?.framer?.props).toEqual({});
});

it("chooses a canvas component's picture with the image picker", async () => {
  act(() => root.unmount());
  root = createRoot(host);
  const photo = {
    ...label,
    body: null,
    imageUrl: "https://example.com/a.jpg",
    kind: "image" as const,
    lid: "photo",
  };
  const withPicture: ReviewConceptElement = {
    ...cta,
    canvasComponent: {
      ...(cta.canvasComponent as NonNullable<typeof cta.canvasComponent>),
      layers: [photo] as never,
      props: [
        {
          field: "image",
          id: "p-photo",
          lid: "photo",
          name: "Photo",
          overridable: true,
          type: "image",
        },
      ],
    },
    id: "pic-layer",
  };
  let card: ReviewConceptElement = {
    ...createConceptElement("card"),
    slots: { body: { elements: [withPicture] } },
  };
  const render = () =>
    root.render(
      <ReviewConceptElementFields
        element={card}
        onChange={(patch) => {
          card = { ...card, ...patch };
          render();
        }}
        onDuplicate={() => undefined}
        onRemove={() => undefined}
        showAllProps
      />
    );
  act(render);
  const child = host.querySelector(
    'section[aria-label="canvas component"]'
  ) as HTMLElement;
  if (!child.querySelector('[aria-label="Photo"]')) {
    await userEvent.click(
      child.querySelector("header button") as HTMLButtonElement
    );
  }
  expect(
    (child.querySelector('[aria-label="Photo"]') as HTMLInputElement).value
  ).toBe("https://example.com/a.jpg");
  const choose = [...child.querySelectorAll("button")].find(
    (b) => b.textContent === "Choose image"
  );
  expect(choose).toBeTruthy();
  await userEvent.click(choose as HTMLButtonElement);
  await vi.waitFor(() =>
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  );
});
