import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { AssetAgent } from "../../../../config/assetSkills";
import { AssetAgents } from "../../../../src/components/admin/AssetAgents";

const saveAgent = vi.fn(async (_agent: unknown, _id?: string) => ({
  agents: [],
  skills: [],
  views: [],
}));

vi.mock("../../../../src/services/assetSkillsApi", () => ({
  assetSkillsApi: {
    saveAgent: (sent: unknown, id?: string) => saveAgent(sent, id),
  },
}));
vi.mock("../../../../src/components/admin/AgentTarget", () => ({
  AgentTarget: () => null,
  fromTargetValue: () => ({ target: null, viewId: null }),
  targetValue: () => "",
  useAgentTargets: () => [],
}));

const agent: AssetAgent = {
  enabled: true,
  id: "a1",
  lastRunAt: null,
  lastSummary: null,
  name: "Page helper",
  prompt: "",
  schedule: "manual",
  skillId: "s1",
  target: null,
  viewId: null,
};

it("gives an agent a prompt from its edit form, and shows it", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <AssetAgents
        agents={[agent]}
        onChange={() => undefined}
        onRan={() => undefined}
        skills={[
          { id: "s1", instruction: "Do it.", name: "Pages", output: "actions" },
        ]}
        views={[]}
      />
    );
    await Promise.resolve();
  });
  await page.getByRole("button", { name: "Edit Page helper" }).click();
  await userEvent.fill(
    page.getByRole("textbox", { name: "Prompt" }),
    "Add a pricing section."
  );
  await page.getByRole("button", { name: "Save agent" }).click();
  expect(saveAgent).toHaveBeenCalledWith(
    expect.objectContaining({
      name: "Page helper",
      prompt: "Add a pricing section.",
    }),
    "a1"
  );
  await act(async () => {
    root.render(
      <AssetAgents
        agents={[{ ...agent, prompt: "Add a pricing section." }]}
        onChange={() => undefined}
        onRan={() => undefined}
        skills={[]}
        views={[]}
      />
    );
    await Promise.resolve();
  });
  expect(host.textContent).toContain("Add a pricing section.");
  act(() => root.unmount());
  host.remove();
});
