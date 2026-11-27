import Add01Icon from "@hugeicons-pro/core-stroke-sharp/Add01Icon";
import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import FilterRemoveIcon from "@hugeicons-pro/core-stroke-sharp/FilterRemoveIcon";
import FolderAddIcon from "@hugeicons-pro/core-stroke-sharp/FolderAddIcon";
import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import { useEffect, useMemo, useState } from "react";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Input } from "../kit/Input";
import { Select } from "../kit/Select";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { go, type Project, projectPath, useProjects } from "../navigation";
import { ProjectTable, ProjectTableSkeleton } from "../ProjectTable";
import posthog from "../posthog";
import { AppIcon } from "./AppIcon";
import {
  DeleteProjectDialog,
  NewProjectDialog,
  RenameProjectDialog,
} from "./ProjectDialogs";
import "./Dashboard.css";

const LOAD_DELAY_MS = 450;
const SORTS = [
  { label: "Last updated", value: "updated" },
  { label: "Name (A–Z)", value: "name" },
  { label: "Progress", value: "progress" },
];
const FILTER_KEY = "pretext-demo-filter";

function readFilter() {
  try {
    return window.localStorage.getItem(FILTER_KEY) ?? "all";
  } catch {
    return "all";
  }
}

function sortProjects(list: Project[], sort: string) {
  if (sort === "name") {
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sort === "progress") {
    return [...list].sort((a, b) => b.progress - a.progress);
  }
  return list;
}

export function Dashboard() {
  const store = useProjects();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(readFilter);
  const [sort, setSort] = useState("updated");
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), LOAD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const changeFilter = (value: string) => {
    setFilter(value);
    try {
      window.localStorage.setItem(FILTER_KEY, value);
    } catch {
      // Remembering the tab is a convenience only.
    }
  };

  const all = store.projects;
  const query = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      sortProjects(
        all.filter(
          (p) =>
            [p.name, p.detail].join(" ").toLowerCase().includes(query) &&
            (filter === "all" ? p.status !== "Archived" : p.status === filter)
        ),
        sort
      ),
    [all, query, filter, sort]
  );

  const metrics = [
    [all.filter((p) => p.status !== "Archived").length, "Active projects"],
    [all.filter((p) => p.status === "In-Progress").length, "In progress"],
    [all.filter((p) => p.status === "Complete").length, "Manuscripts complete"],
    [all.filter((p) => p.status === "Archived").length, "Archived"],
  ] as const;

  const clearFilters = () => {
    setSearch("");
    changeFilter("all");
  };

  let body = <ProjectTableSkeleton />;
  if (!loading && all.length === 0) {
    body = (
      <Card title="No projects yet">
        <Text variant="body">
          A project holds one study: its trial documents, the evidence you
          screen and the manuscript you draft.
        </Text>
        <div className="dashboard__row">
          <Button
            leadingIcon={<AppIcon icon={FolderAddIcon} />}
            onClick={() => setCreating(true)}
          >
            Create a project
          </Button>
          <Button
            leadingIcon={<AppIcon icon={RefreshIcon} />}
            onClick={() => {
              store.reset();
              toast("Example projects restored.");
            }}
            variant="ghost"
          >
            Restore examples
          </Button>
        </div>
      </Card>
    );
  } else if (!loading) {
    body = (
      <ProjectTable
        actions={{
          onArchive: (project) => {
            store.archive(project.id);
            posthog.capture("project_archived");
            toast(`${project.name} archived.`, {
              actionLabel: "Undo",
              onAction: () => store.restore(project.id),
            });
          },
          onDelete: setDeleting,
          onRename: setRenaming,
          onRestore: (project) => {
            store.restore(project.id);
            posthog.capture("project_restored");
            toast(`${project.name} restored.`);
          },
        }}
        empty={
          <span className="dashboard__empty">
            No projects match {query ? `“${search.trim()}”` : "this filter"}.{" "}
            <Button
              leadingIcon={<AppIcon icon={FilterRemoveIcon} />}
              onClick={clearFilters}
              variant="no-border-text"
            >
              Clear filters
            </Button>
          </span>
        }
        projects={shown}
      />
    );
  }

  return (
    <main className="dashboard">
      <div className="dashboard__head">
        <div>
          <Text variant="h1">Your Projects</Text>
          <Text variant="lead">
            Manage manuscripts from study context through draft-ready results.
          </Text>
        </div>
        <div className="dashboard__actions">
          <Button
            leadingIcon={<AppIcon icon={AiMagicIcon} />}
            onClick={() => go("/setup")}
            variant="ghost"
          >
            Set up with the assistant
          </Button>
          <Button
            leadingIcon={<AppIcon icon={Add01Icon} />}
            onClick={() => setCreating(true)}
          >
            New project
          </Button>
        </div>
      </div>
      <ul aria-label="Project summary" className="dashboard__metrics">
        {metrics.map(([value, label]) => (
          <li key={label}>
            <Card title={String(value)}>{label}</Card>
          </li>
        ))}
      </ul>
      <div className="dashboard__filters">
        <div className="dashboard__row">
          <Input
            className="dashboard__search"
            label="Search projects"
            onValueChange={setSearch}
            placeholder="Search projects"
            value={search}
          />
          <Select
            className="dashboard__sort"
            label="Sort projects"
            onValueChange={setSort}
            options={SORTS}
            value={sort}
          />
        </div>
      </div>
      <p aria-live="polite" className="dashboard__count">
        {loading ? "" : `${shown.length} of ${all.length} projects shown`}
      </p>
      {body}
      <NewProjectDialog
        onCreate={(input) => {
          const project = store.add(input);
          posthog.capture("project_created", {
            project_count: all.length + 1,
          });
          changeFilter("all");
          toast(`${project.name} created.`, {
            actionLabel: "Open",
            onAction: () => go(projectPath(project.id)),
          });
        }}
        onOpenChange={setCreating}
        open={creating}
      />
      <RenameProjectDialog
        onOpenChange={(open) => {
          if (!open) {
            setRenaming(null);
          }
        }}
        onRename={(name) => {
          if (renaming) {
            store.rename(renaming.id, name);
            toast(`Renamed to ${name.trim()}.`);
          }
        }}
        project={renaming}
      />
      <DeleteProjectDialog
        onDelete={() => {
          if (deleting) {
            const undo = store.remove(deleting.id);
            posthog.capture("project_deleted");
            toast(`${deleting.name} deleted.`, {
              actionLabel: "Undo",
              onAction: undo,
            });
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
        project={deleting}
      />
    </main>
  );
}
