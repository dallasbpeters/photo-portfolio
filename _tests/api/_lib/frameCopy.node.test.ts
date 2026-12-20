import { describe, expect, it } from "vitest";
import {
  frameCopyPrompt,
  parseFrameVariants,
  readFrameCopyRequest,
} from "../../../api/_lib/frameCopy";
import { EMPTY_KIT } from "../../../config/brandKit";

const req = readFrameCopyRequest({
  boxes: [
    { id: "k", role: "kicker", size: 24, text: "VIASKAI", x: 40, y: 40 },
    {
      id: "h",
      role: "headline",
      size: 90,
      text: "Research moves fast.",
      x: 40,
      y: 90,
    },
    { id: "x", role: "", size: 20, text: "viask.ai", x: 900, y: 1300 },
  ],
  brief: "",
  language: "",
  size: "1080×1350",
});

describe("frame copy", () => {
  it("tells the writer every box, with its job where the layer says", () => {
    expect(req).not.toBeNull();
    const prompt = frameCopyPrompt(EMPTY_KIT, req as NonNullable<typeof req>);
    expect(prompt).toContain("1. [small line over the headline");
    expect(prompt).toContain("2. [headline: short, the main line; 90px type");
    expect(prompt).toContain(
      '3. [job not stated; 20px type, at 900,1300] "viask.ai"'
    );
  });

  it("maps each reply text to its box, and drops a reply of the wrong length", () => {
    const { boxes } = req as NonNullable<typeof req>;
    const [v] = parseFrameVariants(
      '{"variants":[{"angle":"Speed","texts":["NEW","Decide faster.","viask.ai"]},{"angle":"x","texts":["only one"]}]}',
      boxes
    );
    expect(v?.texts).toEqual({ h: "Decide faster.", k: "NEW", x: "viask.ai" });
    expect(parseFrameVariants('{"variants":[{"texts":["a"]}]}', boxes)).toEqual(
      []
    );
  });

  it("refuses a design with no text", () => {
    expect(readFrameCopyRequest({ boxes: [] })).toBeNull();
  });
});
