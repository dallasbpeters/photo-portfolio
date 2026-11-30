import { describe, expect, it } from "vitest";
import type { ConceptStyle } from "../../config/conceptStyle";
import { pickRoles, roleVars } from "../../config/siteComponents";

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
    // One button: the outlined buttons take it too.
    expect(picked["button-secondary"]?.name).toBe("Ghost dark");
    expect(picked.input).toBeUndefined();
  });

  it("takes a dropdown, a tag (or a badge), tabs, a card and a link", () => {
    const picked = pickRoles([
      style("select", "Primary"),
      style("badge", "Status"),
      style("tabs", "Main"),
      style("card", "Plain"),
      style("link", "Body"),
    ]);
    expect(picked.select?.name).toBe("Primary");
    expect(picked.tag?.name).toBe("Status");
    expect(picked.tabs?.name).toBe("Main");
    expect(picked.card?.name).toBe("Plain");
    expect(picked.link?.name).toBe("Body");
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
