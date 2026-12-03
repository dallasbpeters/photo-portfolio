import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../../../../src/hooks/usePhotos", () => ({
  usePhotos: () => ({
    isLoading: false,
    photos: [{ id: "p1", originalUrl: null, url: "https://blob/p1.jpg" }],
  }),
}));

const { ImagePickerDialog } = await import(
  "../../../../src/components/admin/ImagePickerDialog"
);

let host: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = null;
  root = null;
});

it("shows the picker in a near full-screen dialog, closing on a pick", async () => {
  const onPick = vi.fn();
  const onClose = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(<ImagePickerDialog onClose={onClose} onPick={onPick} open />)
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  const dialog = document.querySelector("[data-slot='dialog-content']");
  expect(dialog?.className).toContain("dialog-full");
  expect(dialog?.querySelector(".brand-images__picker--full")).not.toBeNull();
  expect(dialog?.textContent).toContain("Unsplash");
  const photo = dialog?.querySelector<HTMLButtonElement>(".brand-images__pick");
  act(() => photo?.click());
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(onPick).toHaveBeenCalledWith("https://blob/p1.jpg");
  expect(onClose).toHaveBeenCalled();
});
