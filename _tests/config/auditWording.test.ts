import { describe, expect, it } from "vitest";
import { plainAuditText } from "../../config/auditWording.js";

describe("plainAuditText", () => {
  it("drops a law cited in parentheses at the end", () => {
    expect(
      plainAuditText(
        "The export button is small. Make it larger. (Bigger targets are easier to hit — Fitts's Law)"
      )
    ).toBe("The export button is small. Make it larger.");
    expect(
      plainAuditText(
        "Fewer options help. (Fewer choices, faster decisions — Hick's Law)."
      )
    ).toBe("Fewer options help.");
  });

  it("keeps a parenthetical that isn't a citation", () => {
    expect(plainAuditText("Use the primary color (#0d23bd).")).toBe(
      "Use the primary color (#0d23bd)."
    );
  });

  it("turns 'we recommend' into the action", () => {
    expect(
      plainAuditText("We recommend moving the filter above the list.")
    ).toBe("Consider moving the filter above the list.");
    expect(
      plainAuditText("The list is long. We recommend that you add a search.")
    ).toBe("The list is long. Add a search.");
    expect(
      plainAuditText("For the header, we recommend a lighter weight.")
    ).toBe("For the header, consider a lighter weight.");
  });
});
