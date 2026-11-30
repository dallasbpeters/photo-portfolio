import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CommentDialog } from "../../../../src/boards/panels/CommentDialog";

const settle = () =>
  act(async () => await new Promise((r) => setTimeout(r, 30)));

it("posts a comment written in its text editor", async () => {
  const onCreate = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <CommentDialog
        itemLabel="this image"
        onCancel={() => undefined}
        onCreate={onCreate}
        submitting={false}
      />
    )
  );
  await settle();
  const name = host.querySelector("input") as HTMLInputElement;
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(name, "Caleb");
    name.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const editor = host.querySelector('[role="textbox"]') as HTMLElement;
  expect(editor).not.toBeNull();
  expect(host.querySelector("textarea")).toBeNull();
  act(() => {
    editor.focus();
    document.execCommand("insertText", false, "Leave out fabrication");
  });
  await settle();
  const post = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Post comment")
  ) as HTMLButtonElement;
  act(() => post.click());
  expect(onCreate).toHaveBeenCalledWith("Caleb", "Leave out fabrication");
  act(() => root.unmount());
  host.remove();
});
