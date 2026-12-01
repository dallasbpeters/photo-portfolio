import Archive01Icon from "@hugeicons-pro/core-stroke-sharp/Archive01Icon";
import ArchiveRestoreIcon from "@hugeicons-pro/core-stroke-sharp/ArchiveRestoreIcon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-sharp/Delete02Icon";
import File01Icon from "@hugeicons-pro/core-stroke-sharp/File01Icon";
import FolderOpenIcon from "@hugeicons-pro/core-stroke-sharp/FolderOpenIcon";
import MoreHorizontalIcon from "@hugeicons-pro/core-stroke-sharp/MoreHorizontalIcon";
import PencilEdit01Icon from "@hugeicons-pro/core-stroke-sharp/PencilEdit01Icon";
import { Badge, type BadgeVariant } from "./kit/Badge";
import { Button } from "./kit/Button";
import { Menu } from "./kit/Menu";
import { Progress } from "./kit/Progress";
import { Skeleton } from "./kit/Skeleton";
import { Table, type TableColumn, TableStack } from "./kit/Table";
import { Tooltip } from "./kit/Tooltip";
import {
  go,
  type Project,
  projectPath,
  projects as seedProjects,
  stages,
} from "./navigation";
import { AppIcon, MenuLabel } from "./shell/AppIcon";
import "./shell/ProjectTable.css";

export interface ProjectRowActions {
  onArchive: (project: Project) => void;
  onDelete: (project: Project) => void;
  onRename: (project: Project) => void;
  onRestore: (project: Project) => void;
}

const STATUS_BADGE: Record<Project["status"], BadgeVariant> = {
  Archived: "paused",
  Complete: "success",
  "In-Progress": "active",
};

/** The row's action, said once at its end: the name is already in the row. */
const openLabel = (project: Project) =>
  project.status === "Complete" ? "Open " : "Continue ";

const stageSlug = (project: Project) =>
  stages[Math.min(Math.max(project.step, 1), stages.length) - 1][2];

function RowMenu({
  actions,
  project,
}: {
  actions: ProjectRowActions;
  project: Project;
}) {
  const archived = project.status === "Archived";
  return (
    <Menu
      aria-label={`More actions for ${project.name}`}
      className="project-table__more"
      items={[
        {
          id: "open",
          label: <MenuLabel icon={FolderOpenIcon}>Open project</MenuLabel>,
          onSelect: () => go(projectPath(project.id, stageSlug(project))),
        },
        {
          id: "rename",
          label: <MenuLabel icon={PencilEdit01Icon}>Rename</MenuLabel>,
          onSelect: () => actions.onRename(project),
        },
        archived
          ? {
              id: "restore",
              label: <MenuLabel icon={ArchiveRestoreIcon}>Restore</MenuLabel>,
              onSelect: () => actions.onRestore(project),
            }
          : {
              id: "archive",
              label: <MenuLabel icon={Archive01Icon}>Archive</MenuLabel>,
              onSelect: () => actions.onArchive(project),
            },
        {
          id: "delete",
          label: <MenuLabel icon={Delete02Icon}>Delete…</MenuLabel>,
          onSelect: () => actions.onDelete(project),
        },
      ]}
      variant="icon"
    >
      <AppIcon icon={MoreHorizontalIcon} />
    </Menu>
  );
}

function columns(actions: ProjectRowActions): TableColumn<Project>[] {
  return [
    {
      cell: (project) => (
        <TableStack sub={project.detail} title={project.name} />
      ),
      header: "Project",
      key: "project",
    },
    {
      cell: (project) => (
        <Badge variant={STATUS_BADGE[project.status]}>{project.status}</Badge>
      ),
      header: "Status",
      key: "status",
    },
    {
      cell: (project) =>
        project.manuscripts > 0 ? (
          <Button
            aria-label={`Open ${project.manuscripts} manuscript(s) for ${project.name}`}
            className="project-table__manuscripts"
            leadingIcon={<AppIcon icon={File01Icon} />}
            onClick={() => go(projectPath(project.id, "draft"))}
            variant="ghost"
          >
            {project.manuscripts} Available
          </Button>
        ) : (
          <span className="project-table__muted">None yet</span>
        ),
      header: "Manuscripts",
      key: "manuscripts",
    },
    {
      cell: (project) => (
        <Progress
          className="project-table__progress"
          label={`Step ${project.step} of ${stages.length}`}
          value={project.progress}
        />
      ),
      header: "Stage",
      key: "stage",
    },
    {
      cell: (project) => <UpdatedAt project={project} />,
      header: "Last Updated",
      key: "updated",
    },
    {
      cell: (project) => (
        <span className="project-table__actions">
          <Button
            aria-label={`${openLabel(project)} ${project.name}`}
            className="project-table__open"
            disabled={project.status === "Archived"}
            onClick={() => go(projectPath(project.id, stageSlug(project)))}
            trailingIcon={<AppIcon icon={ArrowRight01Icon} />}
            variant="no-border"
          >
            {openLabel(project) + project.name}
          </Button>
          <RowMenu actions={actions} project={project} />
        </span>
      ),
      header: "Actions",
      key: "actions",
    },
  ];
}

const exactDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

/** "12 weeks ago", with the exact date and time on hover. */
function UpdatedAt({ project }: { project: Project }) {
  // Projects saved before exact times were kept fall back to their seed's.
  const at =
    project.updatedAt ??
    seedProjects.find((p) => p.id === project.id)?.updatedAt;
  if (!at) {
    return <>{project.updated}</>;
  }
  const exact = exactDate.format(new Date(at));
  return (
    <Tooltip content={`Last updated ${exact}`}>
      <button
        aria-label={`${project.updated}, ${exact}`}
        className="project-table__updated"
        type="button"
      >
        <time dateTime={at}>{project.updated}</time>
      </button>
    </Tooltip>
  );
}

export function ProjectTable({
  actions,
  empty,
  projects,
}: {
  actions: ProjectRowActions;
  empty?: React.ReactNode;
  projects: Project[];
}) {
  return (
    <div className="project-table">
      <Table
        caption="Your projects"
        columns={columns(actions)}
        empty={empty}
        getRowKey={(project) => project.id}
        // A click anywhere on a row opens the project, as its Continue does.
        onRowClick={(project) => {
          if (project.status !== "Archived") {
            go(projectPath(project.id, stageSlug(project)));
          }
        }}
        rows={projects}
      />
    </div>
  );
}

const SKELETON_ROWS = [0, 1, 2];

export function ProjectTableSkeleton() {
  return (
    <div aria-busy="true" className="project-table" role="status">
      <span className="project-table__sr">Loading projects…</span>
      <Table
        caption="Loading projects"
        columns={[
          {
            cell: () => (
              <span className="project-table__skeleton-stack">
                <Skeleton height={16} width="60%" />
                <Skeleton height={12} width="85%" />
              </span>
            ),
            header: "Project",
            key: "project",
          },
          {
            cell: () => <Skeleton height={24} width={96} />,
            header: "Status",
            key: "status",
          },
          {
            cell: () => <Skeleton height={16} width={88} />,
            header: "Manuscripts",
            key: "manuscripts",
          },
          {
            cell: () => <Skeleton height={28} width={140} />,
            header: "Stage",
            key: "stage",
          },
          {
            cell: () => <Skeleton height={16} width={72} />,
            header: "Last Updated",
            key: "updated",
          },
          {
            cell: () => <Skeleton height={32} width={120} />,
            header: "Actions",
            key: "actions",
          },
        ]}
        getRowKey={(row) => row}
        rows={SKELETON_ROWS}
      />
    </div>
  );
}
