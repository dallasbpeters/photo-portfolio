"use client";

import type { IconSvgElement } from "@hugeicons/react";
import { HugeiconsIcon } from "@hugeicons/react";
import EyeIcon from "@hugeicons-pro/core-stroke-standard/EyeIcon";
import FileEmpty02Icon from "@hugeicons-pro/core-stroke-standard/FileEmpty02Icon";
import FloppyDiskIcon from "@hugeicons-pro/core-stroke-standard/FloppyDiskIcon";
import ViewOffIcon from "@hugeicons-pro/core-stroke-standard/ViewOffIcon";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { IconPicker } from "../../cms/IconPicker";
import { PageEditor } from "../../cms/PageEditor";
import { parsePageIcon, storePageIcon } from "../../config/pageIcon";
import {
  isResumeContent,
  resumeContent,
  resumeOfContent,
} from "../../config/resumePage";
import { type PageRecord, pagesApi } from "../../services/portfolioService";
import { ResumeDesigner } from "../resume/ResumeDesigner";
import { Button } from "../ui/button";
import { CardContent, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { PageLoader } from "../ui/PageLoader";
import { AdminCard, AdminFrame } from "./AdminFrame";
import { BackButton } from "./BackButton";
import { PAGES_KEY } from "./PagesPanel";
import { useRecordPage } from "./useRecordPage";

const LIST = "/admin/pages";

/** One site page in the editor, on its own page (/admin/pages/<slug>). */
export function PageEditPage({ slug }: { slug: string }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const page = useRecordPage(slug, pagesApi.get, {
    listHref: LIST,
    what: "the page",
  });
  if (!page) {
    return <PageLoader label="Opening the page" />;
  }
  return (
    <PageEditorPanel
      onClose={() => router.push(LIST)}
      onSaved={async () => {
        await mutate(PAGES_KEY);
      }}
      page={page}
    />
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
