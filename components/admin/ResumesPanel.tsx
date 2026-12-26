import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import File02Icon from "@hugeicons-pro/core-stroke-standard/File02Icon";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  type ResumeSummary,
  resumePath,
  resumeSlugOf,
} from "../../config/resumeRecord";
import { RESUME_TEMPLATES } from "../../config/resumeTemplates";
import { resumesApi } from "../../services/resumeService";
import { Field } from "../resume/ResumeFields";
import { Button } from "../ui/button";
import { CardContent, CardFooter, CardHeader } from "../ui/card";
import { Input } from "../ui/input";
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
  AdminStatus,
} from "./AdminList";
import { useConfirm } from "./ConfirmProvider";

const said = (e: unknown, fallback: string): string =>
  e instanceof Error ? e.message : fallback;

/** The list is cached: coming back from a resume draws it at once. */
export const RESUMES_KEY = ["resumes"] as const;
export const resumeHref = (slug: string) =>
  `/admin/resumes/${encodeURIComponent(slug)}`;

/**
 * The resumes (/admin/resumes). Each one opens in the builder on its own
 * page, /admin/resumes/<slug> (ResumeEditPage.tsx).
 */
export function ResumesPanel() {
  const { confirm } = useConfirm();
  const router = useRouter();
  const { data: resumes = [], mutate } = useSWR(RESUMES_KEY, () =>
    resumesApi.list().catch((e: unknown) => {
      toast.error(said(e, "Could not load the resumes"));
      throw e;
    })
  );
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState(RESUME_TEMPLATES[0]?.id ?? "");
  const [isBusy, setIsBusy] = useState(false);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const name = title.trim();
    if (!name) {
      return;
    }
    setIsBusy(true);
    try {
      const made = await resumesApi.create({
        slug: resumeSlugOf(name),
        template,
        title: name,
      });
      setTitle("");
      setIsCreating(false);
      await mutate();
      router.push(resumeHref(made.slug));
    } catch (e) {
      toast.error(said(e, "Could not make the resume"));
    } finally {
      setIsBusy(false);
    }
  };

  const remove = async (resume: ResumeSummary) => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description:
        "The resume is removed and its page stops working. This cannot be undone.",
      destructive: true,
      title: `Delete "${resume.title}"?`,
    });
    if (!ok) {
      return;
    }
    try {
      await resumesApi.remove(resume.id);
      toast.success("Resume deleted");
      await mutate();
    } catch (e) {
      toast.error(said(e, "Could not delete the resume"));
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
          {isCreating ? "Cancel" : "New resume"}
        </Button>
      }
      icon={File02Icon}
      title="Resumes"
    >
      {isCreating ? (
        <form onSubmit={(event) => void create(event)}>
          <AdminCard>
            <CardHeader>New resume</CardHeader>
            <CardContent layout="grid">
              <Field
                hint={
                  title.trim() ? (
                    <AdminMono>/resume/{resumeSlugOf(title)}</AdminMono>
                  ) : null
                }
                htmlFor="new-resume-name"
                label="Whose resume"
              >
                <Input
                  autoFocus
                  id="new-resume-name"
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Ada Lovelace"
                  size="lg"
                  value={title}
                />
              </Field>
              <Field
                hint={RESUME_TEMPLATES.find((t) => t.id === template)?.note}
                htmlFor="new-resume-design"
                label="Design to start from"
              >
                <OptionSelect
                  id="new-resume-design"
                  onValueChange={setTemplate}
                  options={RESUME_TEMPLATES.map((t) => ({
                    label: t.label,
                    value: t.id,
                  }))}
                  size="lg"
                  value={template}
                  width="full"
                />
              </Field>
            </CardContent>
            <CardFooter>
              <Button
                disabled={isBusy || !resumeSlugOf(title)}
                type="submit"
                variant="outline"
              >
                Make it
              </Button>
            </CardFooter>
          </AdminCard>
        </form>
      ) : null}

      {resumes.length === 0 ? (
        <AdminEmpty>
          No resumes yet. A new one starts with sample words and a design, so
          you see a whole page at once.
        </AdminEmpty>
      ) : (
        <AdminList>
          {resumes.map((resume) => (
            <AdminListRow
              actions={
                <>
                  <AdminRowLink href={resumePath(resume.slug)}>
                    View
                  </AdminRowLink>
                  <AdminRowAction
                    icon={Edit02Icon}
                    label={`Edit ${resume.title}`}
                    onClick={() => router.push(resumeHref(resume.slug))}
                  />
                  <AdminRowAction
                    danger
                    icon={Delete02Icon}
                    label={`Delete ${resume.title}`}
                    onClick={() => void remove(resume)}
                  />
                </>
              }
              href={resumeHref(resume.slug)}
              key={resume.id}
              meta={<AdminMono>/resume/{resume.slug}</AdminMono>}
              status={
                <AdminStatus
                  tone={resume.status === "published" ? "ready" : "draft"}
                >
                  {resume.status}
                </AdminStatus>
              }
              title={resume.title}
            />
          ))}
        </AdminList>
      )}
    </AdminListPage>
  );
}
