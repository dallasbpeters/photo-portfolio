import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import FileEmpty02Icon from "@hugeicons-pro/core-stroke-standard/FileEmpty02Icon";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { resumeContent } from "../../config/resumePage";
import { sampleResume } from "../../config/resumeSample";
import { type PageSummary, pagesApi } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { CardContent, CardFooter, CardHeader } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { OptionSelect } from "../ui/option-select";
import { AdminCard } from "./AdminFrame";
import {
  AdminEmpty,
  AdminList,
  AdminListPage,
  AdminListRow,
  AdminMono,
  AdminRowAction,
  AdminRowLink,
} from "./AdminList";
import { useConfirm } from "./ConfirmProvider";

/** Mirrors slugify() in api/_lib/pages.ts so the suggested address matches. */
const slugify = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/** The list is cached: coming back from a page draws it at once. */
export const PAGES_KEY = ["pages"] as const;
export const pageHref = (slug: string) =>
  `/admin/pages/${encodeURIComponent(slug)}`;

/**
 * The site's pages (/admin/pages). Each one opens in the editor on its own
 * page, /admin/pages/<slug> (PageEditPage.tsx), so a page being edited is a
 * link and Back returns to the list.
 */
export function PagesPanel() {
  const { confirm } = useConfirm();
  const router = useRouter();
  const { data: pages = [], mutate } = useSWR(PAGES_KEY, () =>
    pagesApi.list().catch((err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Could not load pages");
      throw err;
    })
  );
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newKind, setNewKind] = useState<"page" | "resume">("page");
  const [isBusy, setIsBusy] = useState(false);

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
      await mutate();
      router.push(pageHref(created.slug));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create page");
    } finally {
      setIsBusy(false);
    }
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
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete page");
    }
  };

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
                    onClick={() => router.push(pageHref(page.slug))}
                  />
                  <AdminRowAction
                    danger
                    icon={Delete02Icon}
                    label={`Delete ${page.title}`}
                    onClick={() => void handleDelete(page)}
                  />
                </>
              }
              href={pageHref(page.slug)}
              key={page.id}
              meta={<AdminMono>/{page.slug}</AdminMono>}
              title={page.title}
            />
          ))}
        </AdminList>
      )}
    </AdminListPage>
  );
}
