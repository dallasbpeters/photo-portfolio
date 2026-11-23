import FolderAddIcon from "@hugeicons-pro/core-stroke-sharp/FolderAddIcon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { Button } from "../../kit/Button";
import { Text } from "../../kit/Text";
import { useToast } from "../../kit/Toast";
import { go, projectPath, useProjects } from "../../navigation";
import { saveStudy } from "../../stages/useStudy";
import { AppIcon } from "../AppIcon";
import { answered, nextStep, STEPS, saidFor, studyFrom } from "./setupScript";
import { useSetup } from "./setupStore";

/** Steps by stage, in order, for the sheet's sections. */
const STAGES = [...new Set(STEPS.map((s) => s.stage))].map((stage) => ({
  stage,
  steps: STEPS.filter((s) => s.stage === stage),
}));

/** The project as the answers have built it so far, then Create project. */
export function SetupSheet({ compact = false }: { compact?: boolean }) {
  const { accountId, add } = useProjects();
  const { answers, back, finish } = useSetup();
  const { toast } = useToast();
  const done = nextStep(answers) < 0;
  const count = STEPS.filter((s) => answered(answers, s)).length;

  const create = () => {
    const project = add({
      detail: answers.type ?? "",
      name: answers.name ?? "",
    });
    saveStudy(accountId, project.id, studyFrom(project.id, answers));
    finish();
    toast(`${project.name} created.`);
    go(projectPath(project.id));
  };

  return (
    <aside aria-label="Your project" className="setup__sheet">
      <div className="setup__sheet-head">
        <Text as="h2" variant="section-heading">
          Your project
        </Text>
        <span className="setup__count">
          {count} of {STEPS.length}
        </span>
      </div>
      {compact ? null : (
        <div className="setup__sections">
          {STAGES.map(({ stage, steps }) => (
            <section className="setup__section" key={stage}>
              <h3>{stage}</h3>
              <dl className="setup__fields">
                {steps.map((s) => {
                  const filled = answered(answers, s);
                  return (
                    <div
                      className="setup__field"
                      data-filled={filled ? "" : undefined}
                      key={s.id}
                    >
                      <dt>
                        {filled ? <AppIcon icon={Tick02Icon} /> : null}
                        {s.label}
                        {filled ? (
                          <Button
                            className="setup__change"
                            onClick={() =>
                              back(
                                STEPS.slice(STEPS.indexOf(s)).map((x) => x.id)
                              )
                            }
                            variant="no-border-text"
                          >
                            Change
                          </Button>
                        ) : null}
                      </dt>
                      <dd>{filled ? saidFor(s, answers) : "—"}</dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ))}
        </div>
      )}
      <div className="setup__create">
        <Button
          disabled={!done}
          leadingIcon={<AppIcon icon={FolderAddIcon} />}
          onClick={create}
        >
          Create project
        </Button>
      </div>
    </aside>
  );
}
