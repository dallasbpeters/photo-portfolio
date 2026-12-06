import { Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  type AssetSkill,
  SKILL_OUTPUT_LABELS,
  SKILL_OUTPUTS,
  type SkillOutput,
  STARTER_SKILLS,
} from "../../../config/assetSkills";
import {
  assetSkillsApi,
  type SkillsState,
} from "../../services/assetSkillsApi";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";
import { AssetSkillImport } from "./AssetSkillImport";
import "./AssetSkills.css";

/** The library's skills and agents, shared by the panel and the bulk bar. */
export const useAssetSkills = () =>
  useSWR<SkillsState>("asset-skills", () => assetSkillsApi.list());

const OUTPUT_OPTIONS = SKILL_OUTPUTS.map((value) => ({
  label: SKILL_OUTPUT_LABELS[value],
  value,
}));

type Draft = Omit<AssetSkill, "id"> & { id?: string };

const EMPTY: Draft = { instruction: "", name: "", output: "tags" };

function SkillForm({
  draft,
  onCancel,
  onSaved,
}: {
  draft: Draft;
  onCancel: () => void;
  onSaved: (state: SkillsState) => void;
}) {
  const [value, setValue] = useState(draft);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const { id, ...skill } = value;
      onSaved(await assetSkillsApi.saveSkill(skill, id));
      if (id) {
        toast.message("Saved. Its agents will do every file again.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the skill");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="asset-skills__form">
      <div className="asset-skills__row">
        <Input
          aria-label="Skill name"
          onChange={(e) => setValue({ ...value, name: e.target.value })}
          placeholder="Name, like Tag for search"
          value={value.name}
        />
        <OptionSelect
          aria-label="What it does"
          onValueChange={(output) =>
            setValue({ ...value, output: output as SkillOutput })
          }
          options={OUTPUT_OPTIONS}
          value={value.output}
          width="fit"
        />
      </div>
      <textarea
        aria-label="Instruction"
        className="asset-skills__field"
        onChange={(e) => setValue({ ...value, instruction: e.target.value })}
        placeholder="What Claude should do with each picture, in plain words."
        rows={4}
        value={value.instruction}
      />
      <div className="asset-skills__actions">
        <Button onClick={onCancel} size="sm" type="button" variant="ghost">
          Cancel
        </Button>
        <Button
          disabled={busy || !value.name.trim() || !value.instruction.trim()}
          onClick={() => void save()}
          size="sm"
          type="button"
        >
          Save skill
        </Button>
      </div>
    </div>
  );
}

const COMMENTS = /<!--[\s\S]*?-->/g;
const MARKUP = /[#*_`>|[\]]+/g;
const SPACES = /\s+/g;

/** An instruction's first words as plain text: no markdown, no comments. */
const plainPreview = (instruction: string): string =>
  instruction
    .replace(COMMENTS, " ")
    .replace(MARKUP, " ")
    .replace(SPACES, " ")
    .trim()
    .slice(0, 300);

/** Runs a task skill now, once, with no files: its report as a notice. */
function RunTaskButton({ skill }: { skill: AssetSkill }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const id = toast.loading(`${skill.name}: working…`);
    try {
      const done = await assetSkillsApi.runTask(skill.id, []);
      toast.success(skill.name, {
        description: done.report,
        duration: 20_000,
        id,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The task couldn't run", {
        id,
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      disabled={busy}
      onClick={() => void run()}
      size="sm"
      type="button"
      variant="outline"
    >
      <Play aria-hidden size={14} /> {busy ? "Running…" : "Run"}
    </Button>
  );
}

export function SkillList({
  onChange,
  skills,
}: {
  onChange: (state: SkillsState) => void;
  skills: AssetSkill[];
}) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const missing = STARTER_SKILLS.filter(
    (starter) => !skills.some((s) => s.name === starter.name)
  );
  const remove = async (skill: AssetSkill) => {
    try {
      onChange(await assetSkillsApi.deleteSkill(skill.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete it");
    }
  };
  return (
    <section className="asset-skills__section">
      <header className="asset-skills__head">
        <h3 className="asset-skills__title">Skills</h3>
        <Button
          onClick={() => setEditing(EMPTY)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden size={14} /> New skill
        </Button>
      </header>
      <p className="asset-skills__hint">
        A saved instruction for Claude. One that does tasks works across the
        app; the others work on pictures, one at a time. Run one here or on
        files you select in the Library, or give it to an agent.
      </p>
      <AssetSkillImport onChange={onChange} />
      {editing ? (
        <SkillForm
          draft={editing}
          key={editing.id ?? "new"}
          onCancel={() => setEditing(null)}
          onSaved={(state) => {
            onChange(state);
            setEditing(null);
          }}
        />
      ) : null}
      <ul className="asset-skills__list">
        {skills.map((skill) => (
          <li className="asset-skills__item" key={skill.id}>
            <div className="asset-skills__text">
              <strong>{skill.name}</strong>
              <span className="asset-skills__meta">
                {SKILL_OUTPUT_LABELS[skill.output]}
              </span>
              <span className="asset-skills__instruction">
                {plainPreview(skill.instruction)}
              </span>
            </div>
            {skill.output === "actions" ? (
              <RunTaskButton skill={skill} />
            ) : null}
            <Button
              aria-label={`Edit ${skill.name}`}
              onClick={() => setEditing(skill)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Pencil size={14} />
            </Button>
            <Button
              aria-label={`Delete ${skill.name}`}
              onClick={() => void remove(skill)}
              size="icon-sm"
              tone="danger"
              type="button"
              variant="ghost"
            >
              <Trash2 size={14} />
            </Button>
          </li>
        ))}
      </ul>
      {missing.length > 0 ? (
        <div className="asset-skills__starters">
          <span className="asset-skills__meta">Start from:</span>
          {missing.map((starter) => (
            <Button
              key={starter.name}
              onClick={() => setEditing({ ...starter })}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Plus aria-hidden size={12} /> {starter.name}
            </Button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
