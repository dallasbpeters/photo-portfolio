import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  SKILL_OUTPUT_LABELS,
  SKILL_OUTPUTS,
  type SkillOutput,
} from "../../../config/assetSkills";
import {
  assetSkillsApi,
  type SkillsState,
} from "../../services/assetSkillsApi";
import { Button } from "../ui/button";
import { OptionSelect } from "../ui/option-select";

/**
 * A skill from GitHub: a repo's SKILL.md (config/skillImport.ts), saved with
 * the result chosen here. Most shared skills are tasks (build a site, make a
 * color system), so that is what one is unless chosen otherwise. The same as `npx dp-library-skills add <source>`.
 */
export function AssetSkillImport({
  onChange,
}: {
  onChange: (state: SkillsState) => void;
}) {
  const [source, setSource] = useState("");
  const [output, setOutput] = useState<SkillOutput>("actions");
  const [busy, setBusy] = useState(false);
  const bring = async () => {
    if (!source.trim()) {
      return;
    }
    setBusy(true);
    try {
      onChange(await assetSkillsApi.importSkill(source, output));
      toast.success("Skill added from GitHub");
      setSource("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add that skill");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="asset-skills__form"
      onSubmit={(e) => {
        e.preventDefault();
        void bring();
      }}
    >
      <div className="asset-skills__row">
        <input
          aria-label="npx command, GitHub repo or SKILL.md link"
          className="asset-skills__field"
          onChange={(e) => setSource(e.target.value)}
          placeholder="npx skills add owner/repo, owner/repo@skill, or a SKILL.md link"
          value={source}
        />
        <OptionSelect
          aria-label="What it produces"
          onValueChange={(next) => setOutput(next as SkillOutput)}
          options={SKILL_OUTPUTS.map((value) => ({
            label: SKILL_OUTPUT_LABELS[value],
            value,
          }))}
          value={output}
          width="fit"
        />
        <Button
          disabled={busy || !source.trim()}
          size="sm"
          type="submit"
          variant="outline"
        >
          <Download aria-hidden size={14} />
          {busy ? "Adding…" : "Add from GitHub"}
        </Button>
      </div>
    </form>
  );
}
