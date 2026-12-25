import { describe, expect, it } from "vitest";
import { crc32, zipParts } from "../../../../app/spa-pages/gallery/zipDownload";

const bytes = (text: string) => {
  const encoded = new TextEncoder().encode(text);
  const out = new Uint8Array(new ArrayBuffer(encoded.length));
  out.set(encoded);
  return out;
};

describe("browser zip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(bytes("123456789"))).toBe(0xcb_f4_39_26);
  });

  it("writes a stored archive whose directory points at each file", async () => {
    const files = [
      { bytes: bytes("first"), name: "a.jpg" },
      { bytes: bytes("second file"), name: "Smith – b.jpg" },
    ];
    const blob = new Blob(zipParts(files));
    const view = new DataView(await blob.arrayBuffer());
    const end = view.byteLength - 22;
    expect(view.getUint32(end, true)).toBe(0x06_05_4b_50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const dirStart = view.getUint32(end + 16, true);
    // The second central entry's offset lands on a local header.
    const firstNameLength = view.getUint16(dirStart + 28, true);
    const second = dirStart + 46 + firstNameLength;
    expect(view.getUint32(second, true)).toBe(0x02_01_4b_50);
    const offset = view.getUint32(second + 42, true);
    expect(view.getUint32(offset, true)).toBe(0x04_03_4b_50);
    expect(view.getUint32(offset + 18, true)).toBe("second file".length);
  });
});
