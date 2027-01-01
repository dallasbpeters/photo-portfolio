import Robot01Icon from "@hugeicons-pro/core-stroke-standard/Robot01Icon";
import useSWR from "swr";
import { assetLibraryApi } from "../../services/assetLibraryApi";
import type { SkillsState } from "../../services/assetSkillsApi";
import { AdminListNote, AdminListPage } from "./AdminList";
import { AssetAgents } from "./AssetAgents";
import { SkillList, useAssetSkills } from "./AssetSkills";

/**
 * Skills and agents, as a place of their own in the admin: they work across
 * the app, not only on the Library. A skill that does tasks has every tool
 * the MCP has (api/_lib/agentTask.ts); the others still work on pictures.
 * The Library's Skills & agents button opens the same lists.
 */
export function AgentsPanel() {
  const { data, mutate } = useAssetSkills();
  const { data: views } = useSWR("asset-library-views", () =>
    assetLibraryApi.views()
  );
  const change = (state: SkillsState) =>
    void mutate(state, { revalidate: false });
  return (
    <AdminListPage icon={Robot01Icon} title="Agents">
      <AdminListNote>
        A skill is an instruction. One that does tasks uses the app's tools: the
        Library, boards, brand kits, proposals, invoices, reviews, kit
        components and page frames. Give a skill to an agent to run it every day
        or week. A task run stops at 30 steps or $2. One that asks for covers
        can draw up to four, and what they cost counts toward the $2.
      </AdminListNote>
      {data && !data.ready ? (
        <p className="asset-skills__hint">
          This site's database needs updating before skills can be saved.
        </p>
      ) : null}
      {data ? (
        <>
          <SkillList onChange={change} skills={data.skills} />
          <AssetAgents
            agents={data.agents}
            onChange={change}
            onRan={() => void mutate()}
            skills={data.skills}
            views={views ?? []}
          />
        </>
      ) : (
        <p className="asset-skills__hint">Loading…</p>
      )}
    </AdminListPage>
  );
}
