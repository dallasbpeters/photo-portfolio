import { HugeiconsIcon } from "@hugeicons/react";
import Add01Icon from "@hugeicons-pro/core-stroke-standard/Add01Icon";
import CodeIcon from "@hugeicons-pro/core-stroke-standard/CodeIcon";
import Copy01Icon from "@hugeicons-pro/core-stroke-standard/Copy01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Key01Icon from "@hugeicons-pro/core-stroke-standard/Key01Icon";
import LinkSquare02Icon from "@hugeicons-pro/core-stroke-standard/LinkSquare02Icon";
import PencilEdit02Icon from "@hugeicons-pro/core-stroke-standard/PencilEdit02Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-standard/Tick02Icon";
import UndoIcon from "@hugeicons-pro/core-stroke-standard/UndoIcon";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { framerComponent, scriptSnippet } from "../../config/feedbackSnippets";
import {
  cleanOrigins,
  FEEDBACK_LABELS,
  type FeedbackThread,
} from "../../config/webFeedback";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import {
  type FeedbackProjectSummary,
  type FeedbackStatusFilter,
  feedbackApi,
} from "../../services/feedbackService";
import { Button } from "../ui/button";
import { OptionSelect } from "../ui/option-select";
import {
  AdminEmpty,
  AdminList,
  AdminListHeading,
  AdminListNote,
  AdminListRow,
  AdminMono,
  AdminRowAction,
  AdminStatus,
} from "./AdminList";
import { useConfirm } from "./ConfirmProvider";

/**
 * Website feedback (the Comments page's Websites tab): the websites the
 * feedback widget runs on, the code to put it there, and what clients left.
 *
 * The widget is widget/feedback; its server side is api/_lib/webFeedback.ts.
 */

const REFRESH_MS = 30_000;

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  });

const pathOf = (url: string) => {
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname === "/" ? "" : u.pathname}`;
  } catch {
    return url;
  }
};

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it by hand.");
  }
};

// ── A website ───────────────────────────────────────────────────────────────

interface ProjectDraft {
  framer: boolean;
  kitId: string;
  name: string;
  origins: string;
}

const draftOf = (p?: FeedbackProjectSummary): ProjectDraft => ({
  framer: p?.framer ?? true,
  kitId: p?.kitId ?? "",
  name: p?.name ?? "",
  origins: p?.origins.join("\n") ?? "",
});

const saveText = (busy: boolean, creating: boolean): string => {
  if (busy) {
    return "Saving…";
  }
  return creating ? "Add website" : "Save";
};

function ProjectForm({
  initial,
  kits,
  onCancel,
  onSave,
  creating,
}: {
  initial: ProjectDraft;
  kits: BrandKit[];
  onCancel: () => void;
  onSave: (draft: ProjectDraft) => Promise<void>;
  /** A new website, not an edit: its button says so. */
  creating: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await onSave(draft);
    setBusy(false);
  };
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="grid gap-1 text-sm text-white/70">
        Name
        <input
          className="admin-field"
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="Acme website"
          required
          value={draft.name}
        />
      </label>
      <label className="grid gap-1 text-sm text-white/70">
        Website addresses, one per line
        <textarea
          className="admin-field"
          onChange={(e) => setDraft({ ...draft, origins: e.target.value })}
          placeholder={"https://acme.com\nhttps://staging.acme.com"}
          rows={3}
          value={draft.origins}
        />
      </label>
      <div className="grid gap-1 text-sm text-white/70">
        Who can comment
        <OptionSelect
          aria-label="Who can comment"
          onValueChange={(kitId) => setDraft({ ...draft, kitId })}
          options={[
            { label: "Every client", value: "" },
            ...kits.map((k) => ({
              label: `${k.name}'s clients`,
              value: k.id,
            })),
          ]}
          value={draft.kitId}
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-white/70">
        <input
          checked={draft.framer}
          onChange={(e) => setDraft({ ...draft, framer: e.target.checked })}
          type="checkbox"
        />
        A Framer site adds its own address the first time the widget loads
      </label>
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} size="sm" type="button" variant="ghost">
          Cancel
        </Button>
        <Button disabled={busy} size="sm" type="submit" variant="default">
          {saveText(busy, creating)}
        </Button>
      </div>
    </form>
  );
}

function ProjectRow({
  kits,
  onChanged,
  project,
}: {
  kits: BrandKit[];
  onChanged: () => Promise<void>;
  project: FeedbackProjectSummary;
}) {
  const { confirm } = useConfirm();
  const [editing, setEditing] = useState(false);
  const site = window.location.origin;
  const kit = kits.find((k) => k.id === project.kitId);

  const save = async (draft: ProjectDraft) => {
    try {
      await feedbackApi.updateProject(project.id, {
        framer: draft.framer,
        kitId: draft.kitId || null,
        name: draft.name,
        origins: cleanOrigins(draft.origins),
      });
      setEditing(false);
      await onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    }
  };

  const rotate = async () => {
    const yes = await confirm({
      confirmLabel: "Make a new key",
      description:
        "Every snippet and Framer component with the old key stops working until you paste the new one.",
      title: "Make a new key?",
    });
    if (yes) {
      await feedbackApi.rotateKey(project.id);
      await onChanged();
      toast.success("New key made. Copy the code again.");
    }
  };

  const remove = async () => {
    const yes = await confirm({
      confirmLabel: "Delete",
      description: `${project.name} and all of its feedback are removed for good.`,
      title: "Delete this website?",
    });
    if (yes) {
      await feedbackApi.deleteProject(project.id);
      await onChanged();
    }
  };

  return (
    <AdminListRow
      actions={
        <>
          <AdminRowAction
            icon={CodeIcon}
            label="Copy the script tag"
            onClick={() =>
              void copy(scriptSnippet(site, project.key), "Script tag")
            }
          />
          <AdminRowAction
            icon={Copy01Icon}
            label="Copy the Framer component"
            onClick={() =>
              void copy(framerComponent(site, project.key), "Framer component")
            }
          />
          <AdminRowAction
            icon={PencilEdit02Icon}
            label="Edit"
            onClick={() => setEditing(!editing)}
            pressed={editing}
          />
          <AdminRowAction
            icon={Key01Icon}
            label="Make a new key"
            onClick={() => void rotate()}
          />
          <AdminRowAction
            danger
            icon={Delete02Icon}
            label="Delete"
            onClick={() => void remove()}
          />
        </>
      }
      below={
        editing ? (
          <ProjectForm
            creating={false}
            initial={draftOf(project)}
            kits={kits}
            onCancel={() => setEditing(false)}
            onSave={save}
          />
        ) : null
      }
      meta={
        <>
          <AdminMono>{project.key}</AdminMono>
          <span>
            {project.origins.length > 0
              ? project.origins.map((o) => o.replace("https://", "")).join(", ")
              : "No addresses yet"}
          </span>
          <span>{kit ? `${kit.name}'s clients` : "Every client"}</span>
        </>
      }
      status={
        project.open > 0 ? (
          <AdminStatus tone="pending">{project.open} open</AdminStatus>
        ) : null
      }
      title={project.name}
    />
  );
}

// ── What clients left ───────────────────────────────────────────────────────

function ThreadRow({
  onChanged,
  project,
  thread,
}: {
  onChanged: () => Promise<void>;
  project: FeedbackProjectSummary | undefined;
  thread: FeedbackThread;
}) {
  const { confirm } = useConfirm();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!(project && reply.trim())) {
      return;
    }
    setBusy(true);
    try {
      await feedbackApi.reply(project.id, thread.id, reply);
      setReply("");
      await onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the reply");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async () => {
    await feedbackApi.setResolved(thread.id, !thread.resolved);
    await onChanged();
  };

  const remove = async () => {
    const yes = await confirm({
      confirmLabel: "Delete",
      description:
        "The comment, its screenshot link and its replies are removed for good.",
      title: "Delete this comment?",
    });
    if (yes) {
      await feedbackApi.remove(thread.id);
      await onChanged();
    }
  };

  return (
    <AdminListRow
      actions={
        <>
          <AdminRowAction
            href={thread.url}
            icon={LinkSquare02Icon}
            label="Open the page"
          />
          <AdminRowAction
            icon={thread.resolved ? UndoIcon : Tick02Icon}
            label={thread.resolved ? "Reopen" : "Resolve"}
            onClick={() => void toggle()}
          />
          <AdminRowAction
            danger
            icon={Delete02Icon}
            label="Delete"
            onClick={() => void remove()}
          />
        </>
      }
      below={
        <div className="grid gap-3">
          <p className="whitespace-pre-wrap text-sm">{thread.body}</p>
          {thread.screenshotUrl ? (
            <a
              className="block max-w-md"
              href={thread.screenshotUrl}
              rel="noreferrer"
              target="_blank"
            >
              <img
                alt="What the client saw"
                className="h-auto w-full rounded-control border border-white/10"
                height={900}
                loading="lazy"
                src={thread.screenshotUrl}
                width={1440}
              />
            </a>
          ) : null}
          {thread.replies.map((r) => (
            <div className="rounded-control bg-white/5 px-3 py-2" key={r.id}>
              <p className="text-white/60 text-xs">
                {r.author} · {when(r.createdAt)}
              </p>
              <p className="whitespace-pre-wrap text-sm">{r.body}</p>
            </div>
          ))}
          {thread.resolved ? null : (
            <div className="flex items-start gap-2">
              <textarea
                aria-label={`Reply to ${thread.author}`}
                className="admin-field flex-1"
                onChange={(e) => setReply(e.target.value)}
                placeholder="Reply… (emailed to the client)"
                rows={2}
                value={reply}
              />
              <Button
                disabled={busy || !reply.trim()}
                onClick={() => void send()}
                size="sm"
                type="button"
                variant="outline"
              >
                {busy ? "Sending…" : "Reply"}
              </Button>
            </div>
          )}
        </div>
      }
      meta={
        <>
          <span>{project?.name ?? "Website"}</span>
          <span>{thread.author}</span>
          <span>{when(thread.createdAt)}</span>
          {thread.kind ? <span>{FEEDBACK_LABELS[thread.kind]}</span> : null}
        </>
      }
      status={
        thread.resolved ? <AdminStatus tone="done">Resolved</AdminStatus> : null
      }
      title={thread.pageTitle || pathOf(thread.url)}
    />
  );
}

// ── The tab ─────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { label: "Open", value: "open" },
  { label: "Resolved", value: "resolved" },
  { label: "All", value: "all" },
];

export function WebsiteFeedback() {
  const [projects, setProjects] = useState<FeedbackProjectSummary[] | null>(
    null
  );
  const [threads, setThreads] = useState<FeedbackThread[]>([]);
  const [kits, setKits] = useState<BrandKit[]>([]);
  const [adding, setAdding] = useState(false);
  const [project, setProject] = useState("");
  const [status, setStatus] = useState<FeedbackStatusFilter>("open");

  const load = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([
        feedbackApi.projects(),
        feedbackApi.inbox(project || null, status),
      ]);
      setProjects(p);
      setThreads(t);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load feedback");
      setProjects((p) => p ?? []);
    }
  }, [project, status]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    brandKitsApi
      .list()
      .then(setKits)
      .catch(() => setKits([]));
  }, []);

  const create = async (draft: ProjectDraft) => {
    try {
      await feedbackApi.createProject({
        name: draft.name,
        origins: cleanOrigins(draft.origins),
      });
      setAdding(false);
      await load();
      toast.success("Website added. Copy its code from the row.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add the website");
    }
  };

  if (projects === null) {
    return <AdminListNote>Loading…</AdminListNote>;
  }
  const byId = new Map(projects.map((p) => [p.id, p]));

  return (
    <>
      <AdminListNote>
        The feedback button on clients' websites. Clients sign in with their
        client account, click a spot or drag a box, and comment. Replies here
        are emailed to them.
      </AdminListNote>
      <div className="flex justify-end">
        <Button
          onClick={() => setAdding(!adding)}
          size="sm"
          type="button"
          variant="outline"
        >
          <span className="inline-flex items-center gap-2">
            <HugeiconsIcon aria-hidden icon={Add01Icon} size={16} />
            Add a website
          </span>
        </Button>
      </div>
      {adding ? (
        <div className="rounded-control border border-white/10 p-5">
          <ProjectForm
            creating
            initial={draftOf()}
            kits={kits}
            onCancel={() => setAdding(false)}
            onSave={create}
          />
        </div>
      ) : null}
      {projects.length > 0 ? (
        <AdminList>
          {projects.map((p) => (
            <ProjectRow key={p.id} kits={kits} onChanged={load} project={p} />
          ))}
        </AdminList>
      ) : (
        <AdminEmpty>No websites yet. Add one to get its code.</AdminEmpty>
      )}
      <AdminListHeading>Feedback</AdminListHeading>
      <div className="flex flex-wrap gap-3">
        <OptionSelect
          aria-label="Website"
          onValueChange={setProject}
          options={[
            { label: "Every website", value: "" },
            ...projects.map((p) => ({ label: p.name, value: p.id })),
          ]}
          value={project}
          width="fit"
        />
        <OptionSelect
          aria-label="Status"
          onValueChange={(v) => setStatus(v as FeedbackStatusFilter)}
          options={STATUS_OPTIONS}
          value={status}
          width="fit"
        />
      </div>
      {threads.length > 0 ? (
        <AdminList>
          {threads.map((t) => (
            <ThreadRow
              key={t.id}
              onChanged={load}
              project={t.projectId ? byId.get(t.projectId) : undefined}
              thread={t}
            />
          ))}
        </AdminList>
      ) : (
        <AdminEmpty>
          {status === "open" ? "No open feedback." : "No feedback here."}
        </AdminEmpty>
      )}
    </>
  );
}
