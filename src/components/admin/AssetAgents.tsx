import { Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { SavedView } from "../../../config/assetLibrary";
import {
  AGENT_SCHEDULE_LABELS,
  AGENT_SCHEDULES,
  type AgentSchedule,
  type AssetAgent,
  type AssetSkill,
} from "../../../config/assetSkills";
import {
  assetSkillsApi,
  type SkillsState,
} from "../../services/assetSkillsApi";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";
import {
  AgentTarget,
  fromTargetValue,
  targetValue,
  useAgentTargets,
} from "./AgentTarget";

const SCHEDULE_OPTIONS = AGENT_SCHEDULES.map((value) => ({
  label: AGENT_SCHEDULE_LABELS[value],
  value,
}));
const EVERYTHING = "everything";

type Fields = Omit<AssetAgent, "id" | "lastRunAt" | "lastSummary">;

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        month: "short",
      })
    : "never";

function AgentForm({
  onCancel,
  onSaved,
  skills,
  views,
}: {
  onCancel: () => void;
  onSaved: (state: SkillsState) => void;
  skills: AssetSkill[];
  views: SavedView[];
}) {
  const [value, setValue] = useState<Fields>({
    enabled: true,
    name: "",
    schedule: "daily",
    skillId: skills[0]?.id ?? "",
    target: null,
    viewId: null,
  });
  const targets = useAgentTargets(views);
  const isTask =
    skills.find((s) => s.id === value.skillId)?.output === "actions";
  const save = async () => {
    try {
      const skill = skills.find((s) => s.id === value.skillId);
      onSaved(
        await assetSkillsApi.saveAgent({
          ...value,
          name: value.name.trim() || skill?.name || "Agent",
        })
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the agent");
    }
  };
  return (
    <div className="asset-skills__form">
      <Input
        aria-label="Agent name"
        onChange={(e) => setValue({ ...value, name: e.target.value })}
        placeholder="Name, like Tag new uploads"
        value={value.name}
      />
      <div className="asset-skills__row">
        <OptionSelect
          aria-label="Skill it runs"
          onValueChange={(skillId) => setValue({ ...value, skillId })}
          options={skills.map((s) => ({ label: s.name, value: s.id }))}
          value={value.skillId}
          width="fit"
        />
        {/* A task works anywhere in the app; a picture skill on files. */}
        {isTask ? (
          <AgentTarget
            onChange={(next) =>
              setValue({ ...value, ...fromTargetValue(next) })
            }
            options={targets}
            value={targetValue(value.target, value.viewId)}
          />
        ) : (
          <OptionSelect
            aria-label="Files it works on"
            onValueChange={(viewId) =>
              setValue({
                ...value,
                target: null,
                viewId: viewId === EVERYTHING ? null : viewId,
              })
            }
            options={[
              { label: "The whole library", value: EVERYTHING },
              ...views.map((v) => ({ label: `View: ${v.name}`, value: v.id })),
            ]}
            value={value.viewId ?? EVERYTHING}
            width="fit"
          />
        )}
        <OptionSelect
          aria-label="How often"
          onValueChange={(schedule) =>
            setValue({ ...value, schedule: schedule as AgentSchedule })
          }
          options={SCHEDULE_OPTIONS}
          value={value.schedule}
          width="fit"
        />
      </div>
      <div className="asset-skills__actions">
        <Button onClick={onCancel} size="sm" type="button" variant="ghost">
          Cancel
        </Button>
        <Button
          disabled={!value.skillId}
          onClick={() => void save()}
          size="sm"
          type="button"
        >
          Save agent
        </Button>
      </div>
    </div>
  );
}

function AgentRow({
  agent,
  onChange,
  onRan,
  skills,
  views,
}: {
  agent: AssetAgent;
  onChange: (state: SkillsState) => void;
  onRan: () => void;
  skills: AssetSkill[];
  views: SavedView[];
}) {
  const [running, setRunning] = useState(false);
  const skill = skills.find((s) => s.id === agent.skillId);
  const view = views.find((v) => v.id === agent.viewId);
  const targets = useAgentTargets(views);
  // A task names its target; a picture skill, the files it works on.
  const files = view ? `view ${view.name}` : "whole library";
  const task = targets.find(
    (t) => t.value === targetValue(agent.target, agent.viewId)
  );
  const where =
    skill?.output === "actions"
      ? (task?.label ?? "Anywhere in the app")
      : files;
  // Run now: a turn per request, until its files are done.
  const run = async () => {
    setRunning(true);
    try {
      let left = 1;
      let summary = "";
      for (let turn = 0; left > 0 && turn < 20; turn += 1) {
        // biome-ignore lint/performance/noAwaitInLoops: each turn picks up where the last stopped
        const done = await assetSkillsApi.runAgent(agent.id);
        ({ left, summary } = done);
        if (done.result.done + done.result.failed + done.result.skipped === 0) {
          break;
        }
      }
      toast.success(`${agent.name}: ${summary}`);
      onRan();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The agent couldn't run");
    } finally {
      setRunning(false);
    }
  };
  const toggle = async (enabled: boolean) => {
    try {
      onChange(await assetSkillsApi.saveAgent({ ...agent, enabled }, agent.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the agent");
    }
  };
  return (
    <li className="asset-skills__item">
      <Checkbox
        aria-label={`${agent.name} on`}
        checked={agent.enabled}
        onChange={(e) => void toggle(e.target.checked)}
      />
      <div className="asset-skills__text">
        <strong>{agent.name}</strong>
        <span className="asset-skills__meta">
          {skill?.name ?? "A deleted skill"} · {where} ·{" "}
          {AGENT_SCHEDULE_LABELS[agent.schedule]}
        </span>
        <span className="asset-skills__meta">
          Last run {when(agent.lastRunAt)}
          {agent.lastSummary ? `: ${agent.lastSummary}` : ""}
        </span>
      </div>
      <Button
        disabled={running}
        onClick={() => void run()}
        size="sm"
        type="button"
        variant="outline"
      >
        <Play aria-hidden size={12} /> {running ? "Running…" : "Run now"}
      </Button>
      <Button
        aria-label={`Delete ${agent.name}`}
        onClick={async () => {
          try {
            onChange(await assetSkillsApi.deleteAgent(agent.id));
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Couldn't delete it");
          }
        }}
        size="icon-sm"
        tone="danger"
        type="button"
        variant="ghost"
      >
        <Trash2 size={14} />
      </Button>
    </li>
  );
}

/** Agents: a skill run on its own, on a schedule, each file once. */
export function AssetAgents({
  agents,
  onChange,
  onRan,
  skills,
  views,
}: {
  agents: AssetAgent[];
  onChange: (state: SkillsState) => void;
  onRan: () => void;
  skills: AssetSkill[];
  views: SavedView[];
}) {
  const [adding, setAdding] = useState(false);
  return (
    <section className="asset-skills__section">
      <header className="asset-skills__head">
        <h3 className="asset-skills__title">Agents</h3>
        <Button
          disabled={skills.length === 0}
          onClick={() => setAdding(true)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden size={14} /> New agent
        </Button>
      </header>
      <p className="asset-skills__hint">
        An agent runs one skill by itself, every day or week, on the whole
        library or a saved view. It does each file once, so new files are picked
        up on its next run.
        {skills.length === 0 ? " Make a skill first." : ""}
      </p>
      {adding ? (
        <AgentForm
          onCancel={() => setAdding(false)}
          onSaved={(state) => {
            onChange(state);
            setAdding(false);
          }}
          skills={skills}
          views={views}
        />
      ) : null}
      <ul className="asset-skills__list">
        {agents.map((agent) => (
          <AgentRow
            agent={agent}
            key={agent.id}
            onChange={onChange}
            onRan={onRan}
            skills={skills}
            views={views}
          />
        ))}
      </ul>
    </section>
  );
}
