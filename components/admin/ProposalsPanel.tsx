import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import Invoice03Icon from "@hugeicons-pro/core-stroke-standard/Invoice03Icon";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  type ProposalSummary,
  proposalsApi,
} from "../../services/proposalService";
import { Button } from "../ui/button";
import { CardContent, CardFooter, CardHeader } from "../ui/card";
import { Input } from "../ui/input";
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

const labelClass = "text-sm uppercase tracking-widest text-white/90";

/** Mirrors the API's slug rules so the suggested address is accepted as is. */
const slugify = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const listStatus = (proposal: ProposalSummary): string => {
  if (proposal.acceptance) {
    return "accepted";
  }
  return proposal.sent ? "sent" : proposal.status;
};

/** The status, colored by how far along it is: draft, published, sent, accepted. */
const statusTone = (
  proposal: ProposalSummary
): "done" | "draft" | "pending" | "ready" => {
  if (proposal.acceptance) {
    return "done";
  }
  if (proposal.sent) {
    return "pending";
  }
  return proposal.status === "published" ? "ready" : "draft";
};

/** The list is cached: coming back from a proposal draws it at once. */
export const PROPOSALS_KEY = ["proposals"] as const;
export const proposalHref = (slug: string) =>
  `/admin/proposals/${encodeURIComponent(slug)}`;

/**
 * The proposals list (/admin/proposals). Each one opens on its own page,
 * /admin/proposals/<slug> (ProposalEditPage.tsx).
 */
export function ProposalsPanel() {
  const { confirm } = useConfirm();
  const router = useRouter();
  const { data: proposals = [], mutate } = useSWR(PROPOSALS_KEY, () =>
    proposalsApi.list().catch((err: unknown) => {
      toast.error(
        err instanceof Error ? err.message : "Could not load proposals"
      );
      throw err;
    })
  );
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newClient, setNewClient] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const handleCreate = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      return;
    }
    setIsBusy(true);
    try {
      const created = await proposalsApi.create({
        clientName: newClient.trim(),
        slug: slugify(title),
        status: "draft",
        title,
      });
      toast.success(`"${created.title}" created as a draft`);
      setNewTitle("");
      setNewClient("");
      setIsCreating(false);
      await mutate();
      router.push(proposalHref(created.slug));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create proposal"
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async (proposal: ProposalSummary): Promise<void> => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description:
        "The proposal is removed and its link stops working. This cannot be undone.",
      destructive: true,
      title: `Delete "${proposal.title}"?`,
    });
    if (!ok) {
      return;
    }
    try {
      await proposalsApi.remove(proposal.slug);
      toast.success("Proposal deleted");
      await mutate();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete proposal"
      );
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
          {isCreating ? "Cancel" : "New proposal"}
        </Button>
      }
      icon={Invoice03Icon}
      title="Proposals"
    >
      {isCreating ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => void handleCreate(e)}
        >
          <AdminCard>
            <CardHeader>New proposal</CardHeader>
            <CardContent layout="grid">
              <div className="space-y-2">
                <label className={labelClass} htmlFor="new-proposal-title">
                  Title
                </label>
                <Input
                  autoFocus
                  id="new-proposal-title"
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Pretext launch design"
                  size="lg"
                  value={newTitle}
                />
                {newTitle.trim() ? (
                  <p className="font-mono text-sm text-white/80">
                    /proposal/{slugify(newTitle)}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <label className={labelClass} htmlFor="new-proposal-client">
                  Client (as it should read on the page)
                </label>
                <Input
                  id="new-proposal-client"
                  onChange={(e) => setNewClient(e.target.value)}
                  placeholder="Vin at Viaskai"
                  size="lg"
                  value={newClient}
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

      {proposals.length === 0 ? (
        <AdminEmpty>
          No proposals yet. New ones start with the standard sections filled in;
          add the packages and send the link.
        </AdminEmpty>
      ) : (
        <AdminList>
          {proposals.map((proposal) => (
            <AdminListRow
              actions={
                <>
                  <AdminRowLink href={`/proposal/${proposal.slug}`}>
                    View
                  </AdminRowLink>
                  <AdminRowAction
                    icon={Edit02Icon}
                    label={`Edit ${proposal.title}`}
                    onClick={() => router.push(proposalHref(proposal.slug))}
                  />
                  <AdminRowAction
                    danger
                    icon={Delete02Icon}
                    label={`Delete ${proposal.title}`}
                    onClick={() => void handleDelete(proposal)}
                  />
                </>
              }
              href={proposalHref(proposal.slug)}
              key={proposal.id}
              meta={
                <>
                  {proposal.clientName ? (
                    <span>{proposal.clientName}</span>
                  ) : null}
                  <AdminMono>/proposal/{proposal.slug}</AdminMono>
                </>
              }
              status={
                <AdminStatus tone={statusTone(proposal)}>
                  {listStatus(proposal)}
                </AdminStatus>
              }
              title={proposal.title}
            />
          ))}
        </AdminList>
      )}
    </AdminListPage>
  );
}
