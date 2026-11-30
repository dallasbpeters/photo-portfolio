import { expect, it } from "vitest";
import { designSystemUrl, docsSlugOf } from "../../config/docsSite.js";

it("names a kit's docs page from its words, brackets dropped", () => {
  expect(docsSlugOf("Pretex[t]")).toBe("pretext");
  expect(docsSlugOf("Viaskai")).toBe("viaskai");
  expect(docsSlugOf("Acme Co's Kit")).toBe("acme-cos-kit");
  expect(docsSlugOf("!!!")).toBe("brand");
  expect(designSystemUrl("Pretex[t]")).toBe(
    "https://docs.dallaspeters.com/components/pretext"
  );
});
