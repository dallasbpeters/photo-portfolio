import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CollectionItem } from "../../types";

const shell = vi.hoisted(() => ({
  onSave: null as null | ((blob: Blob, ext: string) => Promise<void>),
}));
const upload = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());

vi.mock("../../editor/ui/PhotoEditorShell", () => ({
  PhotoEditorShell: (props: {
    onSave: (blob: Blob, ext: string) => Promise<void>;
  }) => {
    shell.onSave = props.onSave;
    return null;
  },
}));
vi.mock("../../services/portfolioService", () => ({
  portfolioService: { uploadImageFile: upload },
}));
vi.mock("../../services/libraryService", () => ({
  collectionsApi: { replaceItemImage: replace },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), loading: vi.fn(), success: vi.fn() },
}));

import { CollectionImageEditor } from "../../components/CollectionImageEditor";

const item = {
  id: "item-1",
  kind: "image",
  title: "Plate",
  url: "https://blob.example/old.jpg",
} as CollectionItem;

const render = (node: React.ReactNode) => {
  const root = createRoot(document.createElement("div"));
  act(() => root.render(node));
};

describe("CollectionImageEditor", () => {
  beforeEach(() => {
    upload.mockReset();
    replace.mockReset();
  });

  it("uploads the edit and points the item at it", async () => {
    upload.mockResolvedValue({ url: "https://blob.example/new.jpg" });
    const updated = { ...item, url: "https://blob.example/new.jpg" };
    replace.mockResolvedValue(updated);
    const onSaved = vi.fn();
    const onClose = vi.fn();
    render(
      <CollectionImageEditor
        collectionId="col-1"
        item={item}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
    await shell.onSave?.(new Blob(["x"], { type: "image/jpeg" }), "jpg");
    expect(upload).toHaveBeenCalledWith(
      expect.any(File),
      undefined,
      "collections/edited"
    );
    expect(replace).toHaveBeenCalledWith(
      "col-1",
      "item-1",
      expect.objectContaining({ url: "https://blob.example/new.jpg" })
    );
    expect(onSaved).toHaveBeenCalledWith(updated);
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps the editor open when the save fails", async () => {
    upload.mockRejectedValue(new Error("offline"));
    const onClose = vi.fn();
    render(
      <CollectionImageEditor
        collectionId="col-1"
        item={item}
        onClose={onClose}
        onSaved={vi.fn()}
      />
    );
    await expect(
      shell.onSave?.(new Blob(["x"], { type: "image/jpeg" }), "jpg")
    ).rejects.toThrow("offline");
    expect(replace).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
