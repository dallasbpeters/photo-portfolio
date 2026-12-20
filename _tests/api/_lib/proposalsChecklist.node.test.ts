import { expect, it } from "vitest";
import { withoutChecklist } from "../../../api/_lib/proposals";
import { sanitizeProposalDoc } from "../../../config/proposal";

it("hands a visitor the proposal without the owner's checklist", () => {
  const doc = sanitizeProposalDoc({
    checklist: [{ done: true, id: "a", label: "Deck", postTypes: [] }],
    intro: "Hello",
  });
  const shown = withoutChecklist({ doc, slug: "launch" });
  expect("checklist" in shown.doc).toBe(false);
  expect(shown.doc.intro).toBe("Hello");
  expect(shown.slug).toBe("launch");
  // The owner's copy is not touched.
  expect(doc.checklist).toHaveLength(1);
});
