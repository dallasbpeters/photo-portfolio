import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { FontUploadPanel } from "../../../../src/components/admin/FontUploadPanel";
import { uploadFontFamily } from "../../../../src/services/uploadFontFamily";

vi.mock("../../../../src/services/uploadFontFamily", () => ({
  uploadFontFamily: vi.fn(() =>
    Promise.resolve("u:store1/brand-fonts/acme-sans-abc.css:Acme Sans")
  ),
}));

const fontFile = (name: string) =>
  new File([new Uint8Array(64)], name, { type: "" });

it("reads the family and each cut from the files, then adds the typeface", async () => {
  const onAdd = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<FontUploadPanel onAdd={onAdd} />));

  const input = host.querySelector<HTMLInputElement>("input[type=file]");
  const files = new DataTransfer();
  files.items.add(fontFile("AcmeSans-Regular.woff2"));
  files.items.add(fontFile("AcmeSans-BoldItalic.woff2"));
  act(() => {
    Object.defineProperty(input, "files", { value: files.files });
    input?.dispatchEvent(new Event("change", { bubbles: true }));
  });

  expect(
    host.querySelector<HTMLInputElement>("[aria-label='Family name']")?.value
  ).toBe("Acme Sans");
  const weights = [
    ...host.querySelectorAll<HTMLElement>("[aria-label^='Weight of']"),
  ].map((s) => s.querySelector("[data-slot=select-value]")?.textContent);
  expect(weights).toEqual(["400 Regular", "700 Bold"]);
  const italics = [
    ...host.querySelectorAll<HTMLInputElement>("input[type=checkbox]"),
  ].map((c) => c.checked);
  expect(italics).toEqual([false, true]);
  expect(host.querySelector("select")).toBeNull();

  const upload = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("Upload and add")
  );
  await act(async () => {
    upload?.click();
    await Promise.resolve();
  });
  await vi.waitFor(() => expect(onAdd).toHaveBeenCalled());
  expect(vi.mocked(uploadFontFamily).mock.calls[0]?.[0]).toBe("Acme Sans");
  expect(onAdd).toHaveBeenCalledWith({
    name: "Acme Sans",
    ref: "u:store1/brand-fonts/acme-sans-abc.css:Acme Sans",
    role: "",
    weights: [400, 700],
  });
  act(() => root.unmount());
  host.remove();
});
