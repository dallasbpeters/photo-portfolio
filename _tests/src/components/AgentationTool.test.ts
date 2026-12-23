import { expect, it } from "vitest";
import { agentationReachable } from "../../../src/components/AgentationTool";

it("runs the toolbar where its server can be reached, and nowhere else", () => {
  // The dev server, beside this computer's agentation-mcp.
  expect(agentationReachable("localhost", undefined, null)).toBe(true);
  expect(agentationReachable("127.0.0.1", undefined, null)).toBe(true);
  // The live site, with no endpoint: off, so it doesn't fail every second.
  expect(agentationReachable("www.dallaspeters.com", undefined, null)).toBe(
    false
  );
  // Turned on in this browser, or given an endpoint (a tunnel).
  expect(agentationReachable("www.dallaspeters.com", undefined, "on")).toBe(
    true
  );
  expect(
    agentationReachable("www.dallaspeters.com", "https://notes.example", null)
  ).toBe(true);
});
