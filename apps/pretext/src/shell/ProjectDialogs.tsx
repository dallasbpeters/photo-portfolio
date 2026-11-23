import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-sharp/Delete02Icon";
import FloppyDiskIcon from "@hugeicons-pro/core-stroke-sharp/FloppyDiskIcon";
import FolderAddIcon from "@hugeicons-pro/core-stroke-sharp/FolderAddIcon";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Input } from "../kit/Input";
import { Select } from "../kit/Select";
import { Textarea } from "../kit/Textarea";
import { type Project, useProjects } from "../navigation";
import { AppIcon } from "./AppIcon";
import "./ProjectDialogs.css";

export const STUDY_TYPES = [
  "Randomised controlled trial",
  "Observational cohort",
  "Lab based project",
  "Systematic review",
] as const;

export function nameProblem(
  projects: Project[],
  name: string,
  exceptId?: string
) {
  if (!name.trim()) {
    return "Give the project a name.";
  }
  if (name.trim().length > 60) {
    return "Keep the name under 60 characters.";
  }
  if (
    projects.some(
      (project) =>
        project.id !== exceptId &&
        project.name.trim().toLowerCase() === name.trim().toLowerCase()
    )
  ) {
    return "A project with that name already exists.";
  }
  return null;
}

export function NewProjectDialog({
  onCreate,
  onOpenChange,
  open,
}: {
  onCreate: (input: { detail: string; name: string }) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const { projects } = useProjects();
  const [name, setName] = useState("");
  const [type, setType] = useState<string>(STUDY_TYPES[0]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setNotes("");
      setType(STUDY_TYPES[0]);
      setError(null);
    }
  }, [open]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = nameProblem(projects, name);
    setError(problem);
    if (problem) {
      return;
    }
    onCreate({ detail: notes.trim() || type, name });
    onOpenChange(false);
  };

  return (
    <Dialog
      description="Projects hold one study's documents, evidence and manuscripts."
      onOpenChange={onOpenChange}
      open={open}
      showActions={false}
      title="New project"
    >
      <form className="project-dialog__form" noValidate onSubmit={submit}>
        <Input
          autoFocus
          error={error}
          label="Project name"
          onValueChange={setName}
          placeholder="e.g. LMX-402 Phase II"
          showLabel
          value={name}
          variant="text-field"
        />
        <Select
          label="Study type"
          onValueChange={setType}
          options={STUDY_TYPES}
          showLabel
          value={type}
        />
        <Textarea
          label="Description"
          onValueChange={setNotes}
          placeholder="One line that tells collaborators what this study is"
          rows={3}
          showLabel
          value={notes}
        />
        <div className="project-dialog__actions">
          <Button
            leadingIcon={<AppIcon icon={Cancel01Icon} />}
            onClick={() => onOpenChange(false)}
            variant="ghost"
          >
            Cancel
          </Button>
          <Button leadingIcon={<AppIcon icon={FolderAddIcon} />} type="submit">
            Create project
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function RenameProjectDialog({
  onOpenChange,
  onRename,
  project,
}: {
  onOpenChange: (open: boolean) => void;
  onRename: (name: string) => void;
  project: Project | null;
}) {
  const { projects } = useProjects();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (project) {
      setName(project.name);
      setError(null);
    }
  }, [project]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!project) {
      return;
    }
    const problem = nameProblem(projects, name, project.id);
    setError(problem);
    if (problem) {
      return;
    }
    onRename(name);
    onOpenChange(false);
  };

  return (
    <Dialog
      onOpenChange={onOpenChange}
      open={project !== null}
      showActions={false}
      title="Rename project"
    >
      <form className="project-dialog__form" noValidate onSubmit={submit}>
        <Input
          autoFocus
          error={error}
          label="Project name"
          onValueChange={setName}
          showLabel
          value={name}
          variant="text-field"
        />
        <div className="project-dialog__actions">
          <Button
            leadingIcon={<AppIcon icon={Cancel01Icon} />}
            onClick={() => onOpenChange(false)}
            variant="ghost"
          >
            Cancel
          </Button>
          <Button leadingIcon={<AppIcon icon={FloppyDiskIcon} />} type="submit">
            Save name
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeleteProjectDialog({
  onDelete,
  onOpenChange,
  project,
}: {
  onDelete: () => void;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
}) {
  return (
    <Dialog
      description={
        project
          ? `Delete ${project.name}? Its uploaded documents, evidence and ${project.manuscripts} manuscript draft(s) go with it.`
          : undefined
      }
      onOpenChange={onOpenChange}
      open={project !== null}
      showActions={false}
      title="Delete project"
    >
      <div className="project-dialog__actions">
        <Button
          leadingIcon={<AppIcon icon={Cancel01Icon} />}
          onClick={() => onOpenChange(false)}
          variant="ghost"
        >
          Keep project
        </Button>
        <Button
          leadingIcon={<AppIcon icon={Delete02Icon} />}
          onClick={() => {
            onDelete();
            onOpenChange(false);
          }}
          variant="danger"
        >
          Delete project
        </Button>
      </div>
    </Dialog>
  );
}
