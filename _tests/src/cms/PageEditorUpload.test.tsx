import "../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PageEditor } from "../../../src/cms/PageEditor";
import { ConfirmProvider } from "../../../src/components/admin/ConfirmProvider";

/** A picture pasted into a page is uploaded, then put in at the caret. */

vi.mock("../../../src/services/portfolioService", async (real) => ({
  ...(await real<typeof import("../../../src/services/portfolioService")>()),
  portfolioService: {
    uploadImageFile: () =>
      Promise.resolve({ url: "https://blob.example/pasted.png" }),
  },
}));

it("uploads a pasted picture and puts it in the page", async () => {
  let doc: unknown = null;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => {
    root.render(
      <ConfirmProvider>
        <PageEditor
          onChange={(next) => {
            doc = next;
          }}
          value={{ content: [{ type: "paragraph" }], type: "doc" }}
        />
      </ConfirmProvider>
    );
  });
  const editor = await new Promise<HTMLElement>((done) => {
    const look = () => {
      const found = host.querySelector<HTMLElement>(".ProseMirror");
      if (found) {
        done(found);
      } else {
        setTimeout(look, 20);
      }
    };
    look();
  });
  editor.focus();
  const data = new DataTransfer();
  data.items.add(new File(["png"], "screenshot.png", { type: "image/png" }));
  editor.dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, clipboardData: data })
  );
  await vi.waitFor(() =>
    expect(JSON.stringify(doc)).toContain("https://blob.example/pasted.png")
  );
  await act(() => root.unmount());
  host.remove();
});
