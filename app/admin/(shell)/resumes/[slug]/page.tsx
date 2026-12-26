import type { Metadata } from "next";
import { ResumeEdit } from "../../_panels/panels";

export const metadata: Metadata = { title: "Resume" };

interface Props {
  params: Promise<{ slug: string }>;
}

/** One resume's editor; the list is /admin/resumes. */
export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <ResumeEdit slug={decodeURIComponent(slug)} />;
}
