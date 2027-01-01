import { Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { SavedView } from "../../config/assetLibrary";
import {
  AGENT_SCHEDULE_LABELS,
  AGENT_SCHEDULES,
  type AgentSchedule,
  type AssetAgent,
  type AssetSkill,
  STARTER_AGENTS,
  STARTER_SKILLS,
  type StarterAgent,
} from "../../config/assetSkills";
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

/** A new agent's fields: blank, or a starter's with the skill it runs. */
const startingFields = (
  skills: AssetSkill[],
  starter: StarterAgent | null
): Fields => ({
  enabled: true,
  name: starter?.name ?? "",
  prompt: "",
  schedule: starter?.schedule ?? "daily",
  skillId:
    (starter ? skills.find((s) => s.name === starter.skill) : skills[0])?.id ??
    "",
  target: null,
  viewId: null,
});

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        month: "short",
      })
    : "never";

/** What to write for an agent, shown while its direction is empty. */
const promptHint = (isTask: boolean, starter: StarterAgent | null): string => {
  if (starter) {
    return starter.ask;
  }
  return isTask
    ? "What this agent should do with its skill, like: Add a pricing section to the page, in the brand's components."
    : "What this agent should look for, like: Only tag people and places.";
};

function AgentForm({
  agent,
  onCancel,
  onSaved,
  skills,
  starter = null,
  views,
}: {
  /** The agent to change; none for a new one. */
  agent?: AssetAgent;
  onCancel: () => void;
  onSaved: (state: SkillsState) => void;
  skills: AssetSkill[];
  /** What a new one starts from. */
  starter?: StarterAgent | null;
  views: SavedView[];
}) {
  const [value, setValue] = useState<Fields>(
    agent
      ? {
          enabled: agent.enabled,
          name: agent.name,
          prompt: agent.prompt,
          schedule: agent.schedule,
          skillId: agent.skillId,
          target: agent.target,
          viewId: agent.viewId,
        }
      : startingFields(skills, starter)
  );
  const targets = useAgentTargets(views);
  const isTask =
    skills.find((s) => s.id === value.skillId)?.output === "actions";
  const save = async () => {
    try {
      const skill = skills.find((s) => s.id === value.skillId);
      onSaved(
        await assetSkillsApi.saveAgent(
          {
            ...value,
            name: value.name.trim() || skill?.name || "Agent",
          },
          agent?.id
        )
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
      <textarea
        aria-label="Prompt"
        className="asset-skills__field"
        onChange={(e) => setValue({ ...value, prompt: e.target.value })}
        placeholder={promptHint(isTask, starter)}
        rows={4}
        value={value.prompt}
      />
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
  const [editing, setEditing] = useState(false);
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
  if (editing) {
    return (
      <li>
        <AgentForm
          agent={agent}
          onCancel={() => setEditing(false)}
          onSaved={(state) => {
            onChange(state);
            setEditing(false);
          }}
          skills={skills}
          views={views}
        />
      </li>
    );
  }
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
        {agent.prompt ? (
          <span className="asset-skills__instruction">{agent.prompt}</span>
        ) : null}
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
        aria-label={`Edit ${agent.name}`}
        onClick={() => setEditing(true)}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <Pencil size={14} />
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
  const [starter, setStarter] = useState<StarterAgent | null>(null);
  const close = () => {
    setAdding(false);
    setStarter(null);
  };
  /** Opens a starter's form, with its skill added first when it is missing. */
  const startFrom = async (chosen: StarterAgent) => {
    const skill = STARTER_SKILLS.find((s) => s.name === chosen.skill);
    try {
      if (skill && !skills.some((s) => s.name === chosen.skill)) {
        onChange(await assetSkillsApi.saveSkill(skill));
      }
      setStarter(chosen);
      setAdding(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add its skill");
    }
  };
  const starters = STARTER_AGENTS.filter(
    (one) => !agents.some((agent) => agent.name === one.name)
  );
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
          key={starter?.name ?? "new"}
          onCancel={close}
          onSaved={(state) => {
            onChange(state);
            close();
          }}
          skills={skills}
          starter={starter}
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
      {starters.length > 0 && !adding ? (
        <div className="asset-skills__starters">
          <span className="asset-skills__meta">Start from:</span>
          {starters.map((one) => (
            <Button
              key={one.name}
              onClick={() => void startFrom(one)}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Plus aria-hidden size={12} /> {one.name}
            </Button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
