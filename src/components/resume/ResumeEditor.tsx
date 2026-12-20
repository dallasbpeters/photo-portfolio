import "./ResumeEditor.css";
import { Redo2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import type { ResumeContent } from "../../../config/resumeContent";
import {
  duplicateNode,
  insertChild,
  moveNode,
  type NodePath,
  pathKey,
  removeNode,
} from "../../../config/resumeEdit";
import {
  cleanResumeSlug,
  type ResumeRecord,
  type ResumeStatus,
  resumePath,
} from "../../../config/resumeRecord";
import {
  RESUME_TEMPLATES,
  type ResumeDesign,
  templateDesign,
} from "../../../config/resumeTemplates";
import { resumesApi } from "../../services/resumeService";
import { BackButton } from "../admin/BackButton";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";
import { ResumeContentForm } from "./ResumeContentForm";
import { ResumeFit } from "./ResumeFit";
import { ResumeInspector } from "./ResumeInspector";
import { type OutlineActions, ResumeOutline } from "./ResumeOutline";
import { ResumeView } from "./ResumeView";

/**
 * The resume builder: the words and the layout on the left, the sheet in the
 * middle, and the settings of what is picked on the right.
 *
 * The sheet is the real drawing (ResumeView), so what is seen here is what
 * the page and the PDF show. Design changes can be undone; nothing reaches
 * the site until Save.
 */

const MAX_HISTORY = 60;
const ZOOMS = ["0.6", "0.8", "1"];

interface Draft {
  content: ResumeContent;
  design: ResumeDesign;
  slug: string;
  status: ResumeStatus;
  title: string;
}

const draftOf = (resume: ResumeRecord): Draft => ({
  content: resume.content,
  design: resume.design,
  slug: resume.slug,
  status: resume.status,
  title: resume.title,
});

/** The design with its history: what Undo and Redo step through. */
const useDesignHistory = (
  design: ResumeDesign,
  setDesign: (design: ResumeDesign) => void
) => {
  const past = useRef<ResumeDesign[]>([]);
  const future = useRef<ResumeDesign[]>([]);
  const [, redraw] = useState(0);
  const change = (next: ResumeDesign) => {
    past.current = [...past.current.slice(-MAX_HISTORY), design];
    future.current = [];
    setDesign(next);
  };
  const step = (from: ResumeDesign[], to: ResumeDesign[]) => {
    const next = from.pop();
    if (next) {
      to.push(design);
      setDesign(next);
      redraw((n) => n + 1);
    }
  };
  return {
    canRedo: future.current.length > 0,
    canUndo: past.current.length > 0,
    change,
    redo: () => step(future.current, past.current),
    undo: () => step(past.current, future.current),
  };
};

function Head({
  draft,
  isDirty,
  isSaving,
  onClose,
  onSave,
  set,
  viewSlug,
}: {
  draft: Draft;
  isDirty: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: () => void;
  set: (patch: Partial<Draft>) => void;
  /** The saved address: the page a new one is not at until Save. */
  viewSlug: string;
}) {
  const isLive = draft.status === "published";
  const titleId = useId();
  const slugId = useId();
  return (
    <header className="resume-editor__head">
      <BackButton label="Resumes" onClick={onClose} />
      <div className="resume-editor__identity">
        <label className="resume-editor__name" htmlFor={titleId}>
          <span className="resume-field__label">Name</span>
          <Input
            id={titleId}
            onChange={(event) => set({ title: event.target.value })}
            size="lg"
            value={draft.title}
          />
        </label>
        <label className="resume-editor__name" htmlFor={slugId}>
          <span className="resume-field__label">Address: /resume/</span>
          <Input
            aria-invalid={cleanResumeSlug(draft.slug) ? undefined : true}
            face="mono"
            id={slugId}
            onChange={(event) => set({ slug: event.target.value })}
            size="lg"
            value={draft.slug}
          />
        </label>
      </div>
      <div className="resume-editor__actions">
        <Button
          aria-pressed={isLive}
          onClick={() => set({ status: isLive ? "draft" : "published" })}
          type="button"
          variant={isLive ? "selected" : "outline"}
        >
          {isLive ? "Published" : "Draft"}
        </Button>
        <a
          className="resume-editor__view"
          href={resumePath(viewSlug)}
          rel="noopener"
          target="_blank"
        >
          View page
        </a>
        <Button
          disabled={isSaving || !isDirty}
          onClick={onSave}
          type="button"
          variant="default"
        >
          {isSaving ? "Saving" : "Save"}
        </Button>
      </div>
    </header>
  );
}

export function ResumeEditor({
  onClose,
  onSaved,
  resume,
}: {
  onClose: () => void;
  onSaved: (saved: ResumeRecord) => void;
  resume: ResumeRecord;
}) {
  const { confirm } = useConfirm();
  const [draft, setDraft] = useState<Draft>(() => draftOf(resume));
  const [saved, setSaved] = useState<Draft>(() => draftOf(resume));
  const [isSaving, setIsSaving] = useState(false);
  const [selected, setSelected] = useState<NodePath>([]);
  const [pick, setPick] = useState(0);
  const [tab, setTab] = useState<"words" | "layout">("words");
  const [zoom, setZoom] = useState("1");
  const isDirty = draft !== saved;

  const set = (patch: Partial<Draft>) =>
    setDraft((now) => ({ ...now, ...patch }));
  const history = useDesignHistory(draft.design, (design) => set({ design }));
  const select = (path: NodePath) => {
    setSelected(path);
    setPick((n) => n + 1);
  };

  const save = useCallback(async () => {
    if (!cleanResumeSlug(draft.slug)) {
      toast.error(
        "The address may use lowercase letters, numbers and single hyphens only."
      );
      return;
    }
    setIsSaving(true);
    try {
      const record = await resumesApi.save(resume.id, draft);
      const next = draftOf(record);
      setDraft(next);
      setSaved(next);
      onSaved(record);
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setIsSaving(false);
    }
  }, [draft, onSaved, resume.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "s") {
        event.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const { layout } = draft.design;
  const relayout = (next: ResumeDesign["layout"]) =>
    history.change({ ...draft.design, layout: next });
  const actions: OutlineActions = {
    add: (parent, type) => {
      const made = insertChild(layout, parent, type);
      relayout(made.layout);
      select(made.path);
    },
    duplicate: (path) => {
      const made = duplicateNode(layout, path);
      relayout(made.layout);
      select(made.path);
    },
    move: (path, delta) => relayout(moveNode(layout, path, delta)),
    remove: (path) => {
      relayout(removeNode(layout, path));
      select(path.slice(0, -1));
    },
    select,
  };

  const startAgain = async (id: string) => {
    const template = RESUME_TEMPLATES.find((t) => t.id === id);
    const ok = await confirm({
      confirmLabel: "Use it",
      description:
        "The layout and styles are replaced. Your words stay. Undo puts the old design back.",
      title: `Start again from ${template?.label ?? "this design"}?`,
    });
    if (ok) {
      history.change(templateDesign(id));
      select([]);
    }
  };

  return (
    <div className="resume-editor">
      <Head
        draft={draft}
        isDirty={isDirty}
        isSaving={isSaving}
        onClose={onClose}
        onSave={() => void save()}
        set={set}
        viewSlug={saved.slug}
      />
      <div className="resume-editor__body">
        <aside className="resume-editor__side">
          <div className="resume-editor__tabs">
            <Button
              aria-pressed={tab === "words"}
              onClick={() => setTab("words")}
              size="xs"
              type="button"
              variant={tab === "words" ? "selected" : "ghost"}
            >
              Words
            </Button>
            <Button
              aria-pressed={tab === "layout"}
              onClick={() => setTab("layout")}
              size="xs"
              type="button"
              variant={tab === "layout" ? "selected" : "ghost"}
            >
              Layout
            </Button>
          </div>
          {tab === "words" ? (
            <ResumeContentForm
              content={draft.content}
              onChange={(content) => set({ content })}
            />
          ) : (
            <ResumeOutline
              actions={actions}
              layout={layout}
              selected={selected}
            />
          )}
        </aside>

        <section aria-label="The sheet" className="resume-editor__stage">
          <div className="resume-editor__tools">
            <Button
              aria-label="Undo"
              disabled={!history.canUndo}
              onClick={history.undo}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Undo2 aria-hidden />
            </Button>
            <Button
              aria-label="Redo"
              disabled={!history.canRedo}
              onClick={history.redo}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Redo2 aria-hidden />
            </Button>
            <div className="resume-editor__pick">
              <OptionSelect
                aria-label="Zoom"
                onValueChange={setZoom}
                options={ZOOMS.map((z) => ({
                  label: `${Number(z) * 100}%`,
                  value: z,
                }))}
                size="sm"
                tone="inherit"
                value={zoom}
                width="full"
              />
            </div>
            <div className="resume-editor__pick">
              <OptionSelect
                aria-label="Start again from a design"
                onValueChange={(id) => void startAgain(id)}
                options={RESUME_TEMPLATES.map((t) => ({
                  label: t.label,
                  value: t.id,
                }))}
                placeholder="Start again from…"
                size="sm"
                tone="inherit"
                value=""
                width="full"
              />
            </div>
            <Button
              disabled={selected.length === 0}
              onClick={() => select([])}
              size="xs"
              type="button"
              variant="ghost"
            >
              Pick the sheet
            </Button>
          </div>
          <div className="resume-editor__desk">
            <div className="resume-editor__paper">
              <ResumeFit zoom={Number(zoom)}>
                <ResumeView
                  content={draft.content}
                  design={draft.design}
                  onSelect={(path) => {
                    select(path);
                    setTab("layout");
                  }}
                  selected={pathKey(selected)}
                />
              </ResumeFit>
            </div>
          </div>
        </section>

        <aside className="resume-editor__side">
          <ResumeInspector
            content={draft.content}
            design={draft.design}
            key={pick}
            onDesign={history.change}
            onRename={setSelected}
            selected={selected}
          />
        </aside>
      </div>
    </div>
  );
}
