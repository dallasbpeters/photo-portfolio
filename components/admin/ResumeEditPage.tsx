"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import type { ResumeRecord } from "../../config/resumeRecord";
import { resumesApi } from "../../services/resumeService";
import { ResumeEditor } from "../resume/ResumeEditor";
import { PageLoader } from "../ui/PageLoader";
import { RESUMES_KEY, resumeHref } from "./ResumesPanel";
import { useRecordPage } from "./useRecordPage";

const LIST = "/admin/resumes";

/**
 * One resume in the builder, on its own page (/admin/resumes/<slug>). A
 * save that renames its address keeps the builder open as it is: only the
 * address bar changes, so nothing reloads under the person editing.
 */
export function ResumeEditPage({ slug }: { slug: string }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const loaded = useRecordPage(slug, resumesApi.get, {
    listHref: LIST,
    what: "the resume",
  });
  const [saved, setSaved] = useState<ResumeRecord | null>(null);
  const resume = saved ?? loaded;
  if (!resume) {
    return <PageLoader label="Opening the resume" />;
  }
  return (
    <ResumeEditor
      key={resume.id}
      onClose={() => router.push(LIST)}
      onSaved={(record) => {
        setSaved(record);
        void mutate(RESUMES_KEY);
        if (record.slug !== resume.slug) {
          window.history.replaceState(null, "", resumeHref(record.slug));
        }
      }}
      resume={resume}
    />
  );
}
