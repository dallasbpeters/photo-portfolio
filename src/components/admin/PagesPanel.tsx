import type { IconSvgElement } from "@hugeicons/react";
import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import EyeIcon from "@hugeicons-pro/core-stroke-standard/EyeIcon";
import FileEmpty02Icon from "@hugeicons-pro/core-stroke-standard/FileEmpty02Icon";
import FloppyDiskIcon from "@hugeicons-pro/core-stroke-standard/FloppyDiskIcon";
import ViewOffIcon from "@hugeicons-pro/core-stroke-standard/ViewOffIcon";
import { Plus, X } from "lucide-react";
import type { SubmitEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { parsePageIcon, storePageIcon } from "../../../config/pageIcon.js";
import {
  isResumeContent,
  resumeContent,
  resumeOfContent,
} from "../../../config/resumePage.js";
import { sampleResume } from "../../../config/resumeSample.js";
import { IconPicker } from "../../cms/IconPicker";
import { PageEditor } from "../../cms/PageEditor";
import {
  type PageRecord,
  type PageSummary,
  pagesApi,
} from "../../services/portfolioService";
import { ResumeDesigner } from "../resume/ResumeDesigner";
import { Button } from "../ui/button";
import { CardContent, CardFooter, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { OptionSelect } from "../ui/option-select";
import { AdminCard, AdminFrame } from "./AdminFrame";
import {
  AdminEmpty,
  AdminList,
  AdminListPage,
  AdminListRow,
  AdminMono,
  AdminRowAction,
  AdminRowLink,
} from "./AdminList";
import { BackButton } from "./BackButton";
import { useConfirm } from "./ConfirmProvider";

/** Mirrors slugify() in api/_lib/pages.ts so the suggested address matches. */
const slugify = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export function PagesPanel() {
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  // The address says which page is open, rather than a piece of state: editing
  // is a place you can link someone to, and Back returns to the list instead of
  // leaving the admin entirely.
  const { slug: editingSlug } = useParams<{ slug: string }>();
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [editing, setEditing] = useState<PageRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newKind, setNewKind] = useState<"page" | "resume">("page");
  const [isBusy, setIsBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      setPages(await pagesApi.list());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load pages");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const handleCreate = async (
    e: SubmitEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      return;
    }

    setIsBusy(true);
    try {
      const created = await pagesApi.create({
        // A resume starts filled in, so its density shows before any of it
        // is replaced.
        content:
          newKind === "resume" ? resumeContent(sampleResume()) : undefined,
        slug: slugify(title),
        status: "draft",
        title,
      });
      toast.success(`"${created.title}" created as a draft`);
      setNewTitle("");
      setNewKind("page");
      setIsCreating(false);
      await reload();
      openPage(created.slug);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create page");
    } finally {
      setIsBusy(false);
    }
  };

  /**
   * Loads whichever page the address names.
   *
   * Driven by the URL so a reload, a pasted link and the Back button all land
   * in the same place. `editing` is cleared first, so moving between two pages
   * cannot briefly show the previous one's content in the editor.
   */
  useEffect(() => {
    if (!editingSlug) {
      setEditing(null);
      return;
    }
    let cancelled = false;
    setEditing(null);
    void (async () => {
      try {
        const page = await pagesApi.get(editingSlug);
        if (!cancelled) {
          setEditing(page);
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : "Could not open page"
          );
          navigate("/admin/pages", { replace: true });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editingSlug, navigate]);

  const openPage = (slug: string): void => {
    navigate(`/admin/pages/${encodeURIComponent(slug)}`);
  };

  const closeEditor = (): void => {
    navigate("/admin/pages");
  };

  const handleDelete = async (page: PageSummary): Promise<void> => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description:
        "The page and its content are removed. This cannot be undone.",
      destructive: true,
      title: `Delete "${page.title}"?`,
    });
    if (!ok) {
      return;
    }
    try {
      await pagesApi.remove(page.slug);
      toast.success("Page deleted");
      if (editingSlug === page.slug) {
        closeEditor();
      }
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete page");
    }
  };

  if (editing) {
    return (
      <PageEditorPanel
        onClose={closeEditor}
        onSaved={async () => {
          await reload();
        }}
        page={editing}
      />
    );
  }

  return (
    <AdminListPage
      action={
        <Button
          onClick={() => setIsCreating((v) => !v)}
          type="button"
          variant="ghost"
        >
          {isCreating ? <X size={14} /> : <Plus size={14} />}
          {isCreating ? "Cancel" : "New page"}
        </Button>
      }
      icon={FileEmpty02Icon}
      title="Pages"
    >
      {isCreating ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => void handleCreate(e)}
        >
          <AdminCard>
            <CardHeader>New page</CardHeader>
            <CardContent layout="grid">
              <div className="space-y-2">
                <Label htmlFor="new-page-title">Title</Label>
                <Input
                  autoFocus
                  id="new-page-title"
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Page Title"
                  size="lg"
                  value={newTitle}
                />
                {newTitle.trim() ? (
                  <p className="font-mono text-sm text-white/80">
                    /{slugify(newTitle)}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-page-kind">Kind</Label>
                <OptionSelect
                  id="new-page-kind"
                  onValueChange={(kind) =>
                    setNewKind(kind === "resume" ? "resume" : "page")
                  }
                  options={[
                    { label: "Page", value: "page" },
                    { label: "Resume", value: "resume" },
                  ]}
                  size="lg"
                  value={newKind}
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button
                disabled={isBusy || !newTitle.trim()}
                type="submit"
                variant="outline"
              >
                Create draft
              </Button>
            </CardFooter>
          </AdminCard>
        </form>
      ) : null}

      {pages.length === 0 ? (
        <AdminEmpty>
          No pages yet. Create one and it appears under the site title once
          published.
        </AdminEmpty>
      ) : (
        <AdminList>
          {pages.map((page) => (
            <AdminListRow
              actions={
                <>
                  <AdminRowLink href={`/${page.slug}`}>View</AdminRowLink>
                  <AdminRowAction
                    icon={Edit02Icon}
                    label={`Edit ${page.title}`}
                    onClick={() => openPage(page.slug)}
                  />
                  <AdminRowAction
                    danger
                    icon={Delete02Icon}
                    label={`Delete ${page.title}`}
                    onClick={() => void handleDelete(page)}
                  />
                </>
              }
              key={page.id}
              meta={<AdminMono>/{page.slug}</AdminMono>}
              onOpen={() => openPage(page.slug)}
              title={page.title}
            />
          ))}
        </AdminList>
      )}
    </AdminListPage>
  );
}

function PageEditorPanel({
  page,
  onClose,
  onSaved,
}: {
  page: PageRecord;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<PageRecord>(page);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (overrides: Partial<PageRecord> = {}): Promise<void> => {
    setIsSaving(true);
    try {
      const next = { ...draft, ...overrides };
      const saved = await pagesApi.update(page.slug, {
        content: next.content,
        icon: next.icon,
        order: next.order,
        slug: next.slug,
        status: next.status,
        title: next.title,
      });
      setDraft(saved);
      await onSaved();
      toast.success(
        saved.status === "published" ? "Published" : "Saved as draft"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save page");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminFrame>
      <AdminCard>
        <CardHeader>
          <BackButton label="Pages" onClick={onClose} />
          <CardTitle>
            <HugeiconsIcon aria-hidden icon={FileEmpty02Icon} size={16} />
            {draft.title}
          </CardTitle>
        </CardHeader>

        <CardContent layout="stack">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="page-title">Title</Label>
              <Input
                id="page-title"
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                size="lg"
                value={draft.title}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="page-slug">Address</Label>
              <Input
                face="mono"
                id="page-slug"
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                size="lg"
                value={draft.slug}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="page-icon">Icon (optional)</Label>
              {/* The whole pack: the chosen icon's drawing is saved with the
                  page (config/pageIcon.ts), so visitors never load the pack. */}
              <IconPicker
                id="page-icon"
                library="full"
                onChange={(icon, svg) =>
                  setDraft({ ...draft, icon: storePageIcon(icon, svg) })
                }
                svg={
                  (parsePageIcon(draft.icon)?.svg as IconSvgElement | null) ??
                  null
                }
                value={parsePageIcon(draft.icon)?.name ?? null}
              />
            </div>
          </div>

          {isResumeContent(draft.content) ? (
            <ResumeDesigner
              onChange={(resume) =>
                setDraft({ ...draft, content: resumeContent(resume) })
              }
              value={resumeOfContent(draft.content)}
            />
          ) : (
            <PageEditor
              onChange={(content) => setDraft({ ...draft, content })}
              value={draft.content}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              disabled={isSaving}
              onClick={() => void save()}
              type="button"
              variant="outline"
            >
              <HugeiconsIcon icon={FloppyDiskIcon} size={14} />
              {isSaving ? "Saving…" : "Save"}
            </Button>

            <Button
              disabled={isSaving}
              onClick={() =>
                void save({
                  status: draft.status === "published" ? "draft" : "published",
                })
              }
              type="button"
              variant="ghost"
            >
              {draft.status === "published" ? (
                <HugeiconsIcon icon={EyeIcon} size={14} />
              ) : (
                <HugeiconsIcon icon={ViewOffIcon} size={14} />
              )}
              {draft.status === "published" ? "Unpublish" : "Publish"}
            </Button>

            <span
              className={`text-sm uppercase tracking-micro-wide ${
                draft.status === "published"
                  ? "text-emerald-400/70"
                  : "text-amber-400/70"
              }`}
            >
              {draft.status}
            </span>
          </div>
        </CardContent>
      </AdminCard>
    </AdminFrame>
  );
}
