import { describe, expect, it } from "vitest";
import type { ConceptStyle } from "./conceptStyle";
import { pickRoles, roleVars } from "./siteComponents";

const style = (kind: ConceptStyle["kind"], name: string): ConceptStyle => ({
  id: `${kind}-${name}`,
  kind,
  look: {},
  name,
});

describe("pickRoles", () => {
  it("takes the primary button first and a ghost button second", () => {
    const picked = pickRoles([
      style("button", "Ghost"),
      style("button", "Primary disabled"),
      style("button", "Primary"),
      style("input", "Enter your email"),
    ]);
    expect(picked.button?.name).toBe("Primary");
    expect(picked["button-secondary"]?.name).toBe("Ghost");
    expect(picked.input?.name).toBe("Enter your email");
  });

  it("never picks a state or a button drawn for a dark ground", () => {
    const picked = pickRoles([
      style("button", "Ghost dark"),
      style("button", "Primary diasabled"),
      style("input", "Error"),
    ]);
    expect(picked.button?.name).toBe("Ghost dark");
    expect(picked["button-secondary"]).toBeUndefined();
    expect(picked.input).toBeUndefined();
  });

  it("gives nothing for a kit with no components", () => {
    expect(pickRoles([])).toEqual({});
  });
});

describe("roleVars", () => {
  it("renames the component's own properties to the role's", () => {
    const css = `.button-primary {
  --button-primary-background: var(--kit-a, #08009d);
  --button-primary-radius: 8px;
  --other-thing: 1px;

  background: var(--button-primary-background);
}`;
    expect(roleVars(css, "button-primary", "button")).toEqual({
      "--site-button-background": "var(--kit-a, #08009d)",
      "--site-button-radius": "8px",
    });
  });
});
