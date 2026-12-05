import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

vi.mock("../../../../src/services/portfolioService", () => ({
  portfolioService: {
    uploadImageFile: (file: File) =>
      Promise.resolve({ url: `https://x.test/${file.name}` }),
  },
}));

const { PickerUpload } = await import(
  "../../../../src/components/admin/PickerUpload"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("uploads chosen or dropped pictures, and picks each one", async () => {
  const picked: string[] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <PickerUpload onUploaded={(url) => picked.push(url)}>
        {(button) => <div>{button}</div>}
      </PickerUpload>
    )
  );
  expect(host.textContent).toContain("Upload");
  const input = host.querySelector<HTMLInputElement>('input[type="file"]');
  const files = new DataTransfer();
  files.items.add(new File(["a"], "a.png", { type: "image/png" }));
  await act(async () => {
    Object.defineProperty(input, "files", { value: files.files });
    input?.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((done) => setTimeout(done, 20));
  });
  const drop = new DataTransfer();
  drop.items.add(new File(["b"], "b.jpg", { type: "image/jpeg" }));
  await act(async () => {
    host.querySelector(".brand-images__drop")?.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: drop,
      })
    );
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(picked).toEqual(["https://x.test/a.png", "https://x.test/b.jpg"]);
  act(() => root.unmount());
  host.remove();
});
