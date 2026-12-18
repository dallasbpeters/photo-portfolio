import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import File02Icon from "@hugeicons-pro/core-stroke-standard/File02Icon";
import { Plus, X } from "lucide-react";
import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  type ResumeRecord,
  type ResumeSummary,
  resumePath,
  resumeSlugOf,
} from "../../../config/resumeRecord";
import { RESUME_TEMPLATES } from "../../../config/resumeTemplates";
import { resumesApi } from "../../services/resumeService";
import { ResumeEditor } from "../resume/ResumeEditor";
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

/**
 * The resumes, and the builder for whichever one the address names.
 *
 * Same shape as ProposalsPanel: the URL decides what is open, so a resume
 * being edited is a link you can come back to, and Back returns to the list.
 */
export function ResumesPanel() {
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  const { slug: editingSlug } = useParams<{ slug: string }>();
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [editing, setEditing] = useState<ResumeRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState(RESUME_TEMPLATES[0]?.id ?? "");
  const [isBusy, setIsBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      setResumes(await resumesApi.list());
    } catch (e) {
      toast.error(said(e, "Could not load the resumes"));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const open = (slug: string) =>
    navigate(`/admin/resumes/${encodeURIComponent(slug)}`);

  useEffect(() => {
    if (!editingSlug) {
      setEditing(null);
      return;
    }
    // A save that changed the address has the record already.
    if (editing?.slug === editingSlug) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const record = await resumesApi.get(editingSlug);
        if (!cancelled) {
          setEditing(record);
        }
      } catch (e) {
        if (!cancelled) {
          toast.error(said(e, "Could not open the resume"));
          navigate("/admin/resumes", { replace: true });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editingSlug, editing?.slug, navigate]);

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
      await reload();
      setEditing(made);
      open(made.slug);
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
      await reload();
    } catch (e) {
      toast.error(said(e, "Could not delete the resume"));
    }
  };

  if (editing && editingSlug) {
    return (
      <ResumeEditor
        key={editing.id}
        onClose={() => navigate("/admin/resumes")}
        onSaved={(record) => {
          setEditing(record);
          void reload();
          if (record.slug !== editingSlug) {
            navigate(`/admin/resumes/${encodeURIComponent(record.slug)}`, {
              replace: true,
            });
          }
        }}
        resume={editing}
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
                    onClick={() => open(resume.slug)}
                  />
                  <AdminRowAction
                    danger
                    icon={Delete02Icon}
                    label={`Delete ${resume.title}`}
                    onClick={() => void remove(resume)}
                  />
                </>
              }
              key={resume.id}
              meta={<AdminMono>/resume/{resume.slug}</AdminMono>}
              onOpen={() => open(resume.slug)}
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
