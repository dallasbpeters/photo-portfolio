import useSWR from "swr";
import type { SavedView } from "../../../config/assetLibrary";
import { useBrandKits } from "../../hooks/useBrandKits";
import { boardsApi, pagesApi } from "../../services/portfolioService";
import { OptionSelect } from "../ui/option-select";

/**
 * What a task agent works on: anywhere in the app, or one board, page,
 * brand kit or saved Library view. A board, page or kit is the agent's
 * target (config/assetSkills.ts AGENT_TARGET); a view hands it its files.
 */

const ANYWHERE = "anywhere";

export const targetValue = (target: string | null, viewId: string | null) =>
  target ?? (viewId ? `view:${viewId}` : ANYWHERE);

/** The choice as the agent stores it. */
export const fromTargetValue = (
  value: string
): { target: string | null; viewId: string | null } => {
  if (value.startsWith("view:")) {
    return { target: null, viewId: value.slice("view:".length) };
  }
  return { target: value === ANYWHERE ? null : value, viewId: null };
};

/** Every place a task agent can be pointed at, by its value. */
export const useAgentTargets = (views: SavedView[]) => {
  const { data: boards } = useSWR("agent-target-boards", () =>
    boardsApi.list()
  );
  const { data: pages } = useSWR("agent-target-pages", () => pagesApi.list());
  const { kits } = useBrandKits();
  return [
    { label: "Anywhere in the app", value: ANYWHERE },
    ...(boards ?? []).map((b) => ({
      label: `Board: ${b.title}`,
      value: `board:${b.id}`,
    })),
    ...(pages ?? []).map((p) => ({
      label: `Page: ${p.title}`,
      value: `page:${p.slug}`,
    })),
    ...kits.map((k) => ({
      label: `Brand kit: ${k.name}`,
      value: `kit:${k.id}`,
    })),
    ...views.map((v) => ({
      label: `Library view: ${v.name}`,
      value: `view:${v.id}`,
    })),
  ];
};

export function AgentTarget({
  onChange,
  options,
  value,
}: {
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  value: string;
}) {
  return (
    <OptionSelect
      aria-label="What it works on"
      onValueChange={onChange}
      options={options}
      value={value}
      width="fit"
    />
  );
}
