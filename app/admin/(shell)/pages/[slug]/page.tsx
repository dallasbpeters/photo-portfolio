import type { Metadata } from "next";
import { PageEdit } from "../../_panels/panels";

export const metadata: Metadata = { title: "Page" };

interface Props {
  params: Promise<{ slug: string }>;
}

/** One site page's editor; the list is /admin/pages. */
export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <PageEdit slug={decodeURIComponent(slug)} />;
}
