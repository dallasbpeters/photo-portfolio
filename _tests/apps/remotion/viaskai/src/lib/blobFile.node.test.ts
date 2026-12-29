import { expect, it } from "vitest";
import { wantedPart } from "../../../../../../apps/remotion/viaskai/src/lib/blobFile";

it("reads the parts players ask for", () => {
  expect(wantedPart("bytes=0-1", 1000)).toEqual({ end: 1, start: 0 });
  expect(wantedPart("bytes=500-", 1000)).toEqual({ end: 999, start: 500 });
  expect(wantedPart("bytes=900-5000", 1000)).toEqual({ end: 999, start: 900 });
  expect(wantedPart("bytes=-100", 1000)).toEqual({ end: 999, start: 900 });
});

it("refuses parts the file doesn't have", () => {
  for (const range of ["bytes=1000-", "bytes=9-3", "bytes=-", "items=0-1"]) {
    expect(wantedPart(range, 1000)).toBeNull();
  }
});
