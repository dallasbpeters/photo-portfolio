import type { Metadata } from "next";
import { ProposalEdit } from "../../_panels/panels";

export const metadata: Metadata = { title: "Proposal" };

interface Props {
  params: Promise<{ slug: string }>;
}

/** One proposal's editor; the list is /admin/proposals. */
export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <ProposalEdit slug={decodeURIComponent(slug)} />;
}
