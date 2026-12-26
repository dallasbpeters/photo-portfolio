import type { Metadata } from "next";
import { ReviewEdit } from "../../_panels/panels";

export const metadata: Metadata = { title: "Review" };

interface Props {
  params: Promise<{ slug: string }>;
}

/** One review's editor; the list is /admin/reviews. */
export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <ReviewEdit slug={decodeURIComponent(slug)} />;
}
