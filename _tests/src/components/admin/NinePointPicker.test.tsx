import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { CARD_MEDIA_POSITIONS } from "../../../../config/cardLook.js";
import { NinePointPicker } from "../../../../src/components/admin/NinePointPicker";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("picks one of nine places, and shows the one in use", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const picked: string[] = [];
  await act(() =>
    root.render(
      <NinePointPicker
        label="Picture position"
        onChange={(p) => picked.push(p)}
        points={CARD_MEDIA_POSITIONS}
        value="center"
      />
    )
  );
  const dots = [...host.querySelectorAll("button")];
  expect(dots).toHaveLength(9);
  expect(dots[4]?.getAttribute("aria-pressed")).toBe("true");
  await act(() => dots[0]?.click());
  expect(picked).toEqual(["top left"]);
  await act(() => root.unmount());
  host.remove();
});
