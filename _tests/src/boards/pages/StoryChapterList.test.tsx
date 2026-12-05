import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { defaultStory } from "../../../../config/pageStory.js";
import { StoryChapterList } from "../../../../src/boards/pages/StoryChapterList";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("lists the chapters in order: pick, sort with the keys, remove, add", () => {
  const chapters = defaultStory().chapters.slice(0, 3);
  const calls: string[] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <StoryChapterList
        canAdd
        chapters={chapters}
        label={(ch) => ch.heading || ch.id}
        onAdd={() => calls.push("add")}
        onRemove={(id) => calls.push(`remove ${id}`)}
        onReorder={(ids) => calls.push(`order ${ids.join(",")}`)}
        onSelect={(id) => calls.push(`select ${id}`)}
        selected={chapters[0]?.id ?? ""}
      />
    )
  );
  const [a, b, c] = chapters.map((ch) => ch.id);
  const picks = [
    ...host.querySelectorAll<HTMLButtonElement>(".story-chapters__pick"),
  ];
  expect(picks.map((p) => p.textContent?.slice(0, 1))).toEqual(["1", "2", "3"]);
  act(() => picks[1]?.click());
  expect(calls.at(-1)).toBe(`select ${b}`);
  const handle = host.querySelector<HTMLElement>('[aria-label^="Move"]');
  act(() => {
    handle?.focus();
    handle?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" })
    );
  });
  expect(calls.at(-1)).toBe(`order ${b},${a},${c}`);
  act(() =>
    host.querySelector<HTMLButtonElement>(".story-chapters__remove")?.click()
  );
  expect(calls.at(-1)).toBe(`remove ${a}`);
  act(() =>
    host.querySelector<HTMLButtonElement>(".story-chapters__add")?.click()
  );
  expect(calls.at(-1)).toBe("add");
  act(() => root.unmount());
  host.remove();
});
