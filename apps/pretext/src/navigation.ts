import { createContext, useContext, useSyncExternalStore } from "react";

export const stages = [
  ["Project setup", "Upload your study data", "ingestion"],
  ["Results & Findings", "Review parsed results", "results"],
  ["Evidence Screening", "Search and review literature", "evidence"],
  [
    "Full Text Review",
    "Review text, link evidence, draft interpretations",
    "full-text",
  ],
  ["Manuscript Drafting", "Compose the manuscript", "draft"],
] as const;

export type ProjectStatus = "In-Progress" | "Complete" | "Archived";

export interface Project {
  detail: string;
  /** Stable key used in the route. Never changes after creation. */
  id: string;
  manuscripts: number;
  /** Display name; starts equal to `id` and changes on rename. */
  name: string;
  progress: number;
  status: ProjectStatus;
  step: number;
  updated: string;
  /** When it last changed, for the exact date beside the friendly one. */
  updatedAt?: string;
}

/** Someone else on a project, and the stage they have open now. */
export interface ProjectMember {
  /** A photo URL; without one the avatar shows initials. */
  image?: string;
  name: string;
  role: "Approver" | "Editor" | "Viewer";
  /** Index into `stages` of the stage they are viewing. */
  stage: number;
}

/**
 * The other members of each project (Vin #68). Presence shows only on a
 * project with other members; a single-member project shows none. LMX-318
 * is the demo's team project.
 */
export const projectMembers: Record<string, ProjectMember[]> = {
  "LMX-318": [
    { name: "Priya Shah", role: "Editor", stage: 1 },
    { name: "Tom Reed", role: "Approver", stage: 2 },
  ],
};

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY).toISOString();

/** Seed data the demo starts from (and returns to on reset). */
export const projects: Project[] = [
  {
    detail: "Lab based project test",
    id: "LMX-318",
    manuscripts: 1,
    name: "LMX-318",
    progress: 50,
    status: "In-Progress",
    step: 1,
    updated: "Today",
    updatedAt: daysAgo(0),
  },
  {
    detail: "Observational pharmacoeconomic study",
    id: "RA DMARD Vin Thesis",
    manuscripts: 2,
    name: "RA DMARD Vin Thesis",
    progress: 52,
    status: "In-Progress",
    step: 2,
    updated: "12 weeks ago",
    updatedAt: daysAgo(84),
  },
  {
    detail: "Lab based project test",
    id: "RF-0569",
    manuscripts: 1,
    name: "RF-0569",
    progress: 100,
    status: "Complete",
    step: 5,
    updated: "2 days ago",
    updatedAt: daysAgo(2),
  },
];

export const projectPath = (project: string, stage = "ingestion") =>
  `#/project/${encodeURIComponent(project)}/${stage}`;

const subscribeHash = (onHashChange: () => void) => {
  window.addEventListener("hashchange", onHashChange);
  return () => window.removeEventListener("hashchange", onHashChange);
};

export function useRoute() {
  return useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.slice(1) || "/login"
  );
}

export function go(path: string) {
  window.location.hash = path.startsWith("#") ? path : `#${path}`;
}

/* ---------- Projects store (memory + localStorage) ---------- */

export function createProjectStore(accountId: string) {
  const storageKey = `pretext-projects:${accountId}`;

  function readStored(): Project[] {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) {
        return projects;
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Project[]) : projects;
    } catch {
      return projects;
    }
  }

  let current: Project[] = readStored();
  const listeners = new Set<() => void>();

  function commit(next: Project[]) {
    current = next;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Storage is a convenience; the demo keeps working in memory.
    }
    for (const listener of listeners) {
      listener();
    }
  }

  const subscribeProjects = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const update = (id: string, patch: Partial<Project>) =>
    commit(
      current.map((project) =>
        project.id === id
          ? {
              ...project,
              ...patch,
              updated: "Just now",
              updatedAt: new Date().toISOString(),
            }
          : project
      )
    );

  function uniqueId(name: string) {
    const base = name.trim() || "Untitled project";
    let id = base;
    let n = 2;
    while (current.some((project) => project.id === id)) {
      id = `${base} (${n})`;
      n += 1;
    }
    return id;
  }

  return {
    accountId,
    add(input: { detail: string; name: string }): Project {
      const name = input.name.trim();
      const project: Project = {
        detail: input.detail.trim() || "New study",
        id: uniqueId(name),
        manuscripts: 0,
        name,
        progress: 0,
        status: "In-Progress",
        step: 1,
        updated: "Just now",
        updatedAt: new Date().toISOString(),
      };
      commit([project, ...current]);
      return project;
    },
    archive: (id: string) => update(id, { status: "Archived" }),
    find: (id: string) => current.find((project) => project.id === id),
    get: () => current,
    remove(id: string) {
      const index = current.findIndex((project) => project.id === id);
      const removed = current[index];
      commit(current.filter((project) => project.id !== id));
      return () => {
        if (removed && !current.some((project) => project.id === id)) {
          const next = [...current];
          next.splice(Math.min(index, next.length), 0, removed);
          commit(next);
        }
      };
    },
    rename: (id: string, name: string) => update(id, { name: name.trim() }),
    reset: () => commit(projects),
    restore: (id: string) => {
      const project = current.find((p) => p.id === id);
      update(id, {
        status: project && project.progress >= 100 ? "Complete" : "In-Progress",
      });
    },
    subscribe: subscribeProjects,
  };
}
export const ProjectContext = createContext<ReturnType<
  typeof createProjectStore
> | null>(null);

export function useProjects() {
  const store = useContext(ProjectContext);
  if (!store) {
    throw new Error("Pretext project context is missing.");
  }
  const list = useSyncExternalStore(store.subscribe, store.get);
  return { projects: list, ...store };
}
