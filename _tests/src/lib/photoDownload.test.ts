import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadPhotos, photoFileNames } from "../../../src/lib/photoDownload";

const photo = (title: string, url: string) => ({ title, url });

describe("photoFileNames", () => {
  it("names a file by the photo's title and the stored file's type", () => {
    expect(
      photoFileNames([
        photo("Dunes at dusk", "https://x.blob.test/a/abc123.webp"),
        photo("Harbor", "https://x.blob.test/a/def.PNG?token=1"),
      ])
    ).toEqual(["Dunes at dusk.webp", "Harbor.png"]);
  });

  it("numbers a repeated title, so a ZIP keeps both", () => {
    expect(
      photoFileNames([
        photo("Dunes", "https://x.test/1.jpg"),
        photo("Dunes", "https://x.test/2.jpg"),
        photo("dunes", "https://x.test/3.jpg"),
        photo("Dunes", "https://x.test/4.png"),
      ])
    ).toEqual(["Dunes.jpg", "Dunes 2.jpg", "dunes 3.jpg", "Dunes.png"]);
  });

  it("falls back to a plain name and jpg", () => {
    expect(
      photoFileNames([photo("///", "https://x.test/no-extension")])
    ).toEqual(["photo.jpg"]);
  });
});

describe("downloadPhotos", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const saved = () => {
    const names: string[] = [];
    const blobs: Blob[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function click(this: HTMLAnchorElement) {
        names.push(this.download);
      }
    );
    const create = URL.createObjectURL.bind(URL);
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return create(blob);
    });
    return { blobs, names };
  };

  const serve = (ok = true) =>
    vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() =>
        Promise.resolve(new Response("pixels", { status: ok ? 200 : 404 }))
      );

  it("saves one photo as its own file", async () => {
    const { names } = saved();
    serve();
    const count = await downloadPhotos([
      photo("Harbor", "https://x.test/h.jpg"),
    ]);
    expect(count).toBe(1);
    expect(names).toEqual(["Harbor.jpg"]);
  });

  it("saves several photos as one ZIP that holds each file", async () => {
    const { blobs, names } = saved();
    serve();
    const count = await downloadPhotos(
      [
        photo("Harbor", "https://x.test/h.jpg"),
        photo("Dunes", "https://x.test/d.png"),
      ],
      "Landscapes"
    );
    expect(count).toBe(2);
    expect(names).toEqual(["Landscapes.zip"]);
    const text = await blobs[0].text();
    expect(text).toContain("Harbor.jpg");
    expect(text).toContain("Dunes.png");
  });

  it("fails, and saves nothing, when a photo cannot be read", async () => {
    const { names } = saved();
    serve(false);
    await expect(
      downloadPhotos([photo("Harbor", "https://x.test/h.jpg")])
    ).rejects.toThrow('Couldn\'t download "Harbor"');
    expect(names).toEqual([]);
  });
});
