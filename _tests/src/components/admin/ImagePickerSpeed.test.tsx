import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "../../../../src/components/ui/dialog";

const overlayFilter = async (size: "full" | "sm") => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <Dialog open>
        <DialogContent size={size}>
          <DialogTitle>Pick</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    await Promise.resolve();
  });
  const overlay = document.querySelector<HTMLElement>(
    '[data-slot="dialog-overlay"]'
  );
  const filter = overlay ? getComputedStyle(overlay).backdropFilter : "";
  act(() => root.unmount());
  host.remove();
  return filter;
};

it("blurs behind a small dialog, but not behind one that covers the window", async () => {
  expect(await overlayFilter("sm")).toContain("blur");
  expect(await overlayFilter("full")).toBe("none");
});
