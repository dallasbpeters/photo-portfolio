import { afterEach, describe, expect, it, vi } from "vitest";
import { exportAssets } from "../../../../src/components/admin/assetExport";

const toasts = vi.hoisted(() => ({
  error: vi.fn(),
  loading: vi.fn(() => "toast-1"),
  success: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: toasts }));
vi.mock("../../../../src/lib/posthog", () => ({
  default: { capture: vi.fn() },
}));

const saved = () => {
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    function click(this: HTMLAnchorElement) {
      names.push(this.download);
    }
  );
  return names;
};

describe("exportAssets", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("saves one Library file under its title and says so", async () => {
    const names = saved();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("pixels"));
    await exportAssets([{ title: "Harbor", url: "https://x.test/h.webp" }]);
    expect(names).toEqual(["Harbor.webp"]);
    expect(toasts.success).toHaveBeenCalledWith("File exported", {
      id: "toast-1",
    });
  });

  it("saves several files as library.zip", async () => {
    const names = saved();
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(new Response("pixels"))
    );
    await exportAssets([
      { title: "Harbor", url: "https://x.test/h.webp" },
      { title: "Reel", url: "https://x.test/r.mp4" },
    ]);
    expect(names).toEqual(["library.zip"]);
    expect(toasts.success).toHaveBeenCalledWith(
      "Exported 2 files as library.zip",
      { id: "toast-1" }
    );
  });

  it("names the file that a host would not let it read", async () => {
    const names = saved();
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("Failed to fetch")
    );
    await exportAssets([{ title: "Harbor", url: "https://x.test/h.webp" }]);
    expect(names).toEqual([]);
    expect(toasts.error).toHaveBeenCalledWith('Couldn\'t download "Harbor"', {
      id: "toast-1",
    });
  });

  it("does nothing with nothing selected", async () => {
    await exportAssets([]);
    expect(toasts.loading).not.toHaveBeenCalled();
  });
});
