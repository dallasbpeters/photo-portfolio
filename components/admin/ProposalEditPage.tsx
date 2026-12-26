"use client";

import { useRouter } from "next/navigation";
import { useSWRConfig } from "swr";
import { proposalsApi } from "../../services/proposalService";
import { PageLoader } from "../ui/PageLoader";
import { ProposalEditor } from "./ProposalEditor";
import { PROPOSALS_KEY, proposalHref } from "./ProposalsPanel";
import { useRecordPage } from "./useRecordPage";

const LIST = "/admin/proposals";

/** One proposal, on its own page (/admin/proposals/<slug>). */
export function ProposalEditPage({ slug }: { slug: string }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const proposal = useRecordPage(slug, proposalsApi.get, {
    listHref: LIST,
    what: "the proposal",
  });
  if (!proposal) {
    return <PageLoader label="Opening the proposal" />;
  }
  return (
    <ProposalEditor
      onClose={() => router.push(LIST)}
      onSaved={async (saved) => {
        await mutate(PROPOSALS_KEY);
        // A renamed address moves the page with it, so a reload after
        // saving does not land on a 404.
        if (saved.slug !== slug) {
          router.replace(proposalHref(saved.slug));
        }
      }}
      proposal={proposal}
    />
  );
}
