import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Edit02Icon from "@hugeicons-pro/core-stroke-standard/Edit02Icon";
import SearchVisualIcon from "@hugeicons-pro/core-stroke-standard/SearchVisualIcon";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { type ReviewSummary, reviewsApi } from "../../services/reviewService";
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

const listStatus = (review: ReviewSummary): string =>
  review.sent ? "sent" : review.status;

/** The status tone, by how far along it is: draft, published, sent. */
const statusTone = (review: ReviewSummary): "draft" | "pending" | "ready" => {
  if (review.sent) {
    return "pending";
  }
  return review.status === "published" ? "ready" : "draft";
};

/** The list is cached: coming back from a review draws it at once. */
export const REVIEWS_KEY = ["reviews"] as const;
export const reviewHref = (slug: string) =>
  `/admin/reviews/${encodeURIComponent(slug)}`;

/**
 * The reviews list (/admin/reviews). Each one opens on its own page,
 * /admin/reviews/<slug> (ReviewEditPage.tsx).
 */
export function ReviewsPanel() {
  const { confirm } = useConfirm();
  const router = useRouter();
  const { data: reviews = [], mutate } = useSWR(REVIEWS_KEY, () =>
    reviewsApi.list().catch((err: unknown) => {
      toast.error(
        err instanceof Error ? err.message : "Could not load reviews"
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
      const created = await reviewsApi.create({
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
      router.push(reviewHref(created.slug));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create review"
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async (review: ReviewSummary): Promise<void> => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description:
        "The review is removed and its link stops working. This cannot be undone.",
      destructive: true,
      title: `Delete "${review.title}"?`,
    });
    if (!ok) {
      return;
    }
    try {
      await reviewsApi.remove(review.slug);
      toast.success("Review deleted");
      await mutate();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete review"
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
          {isCreating ? "Cancel" : "New review"}
        </Button>
      }
      icon={SearchVisualIcon}
      title="Reviews"
    >
      {isCreating ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => void handleCreate(e)}
        >
          <AdminCard>
            <CardHeader>New review</CardHeader>
            <CardContent layout="grid">
              <div className="space-y-2">
                <label className={labelClass} htmlFor="new-review-title">
                  Title
                </label>
                <Input
                  autoFocus
                  id="new-review-title"
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Pretext launch design"
                  size="lg"
                  value={newTitle}
                />
                {newTitle.trim() ? (
                  <p className="font-mono text-sm text-white/80">
                    /review/{slugify(newTitle)}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <label className={labelClass} htmlFor="new-review-client">
                  Client (as it should read on the page)
                </label>
                <Input
                  id="new-review-client"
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

      {reviews.length === 0 ? (
        <AdminEmpty>
          No reviews yet. Make one, capture or upload the screens, pin the
          notes, and send the link.
        </AdminEmpty>
      ) : (
        <AdminList>
          {reviews.map((review) => (
            <AdminListRow
              actions={
                <>
                  <AdminRowLink href={`/review/${review.slug}`}>
                    View
                  </AdminRowLink>
                  <AdminRowAction
                    icon={Edit02Icon}
                    label={`Edit ${review.title}`}
                    onClick={() => router.push(reviewHref(review.slug))}
                  />
                  <AdminRowAction
                    danger
                    icon={Delete02Icon}
                    label={`Delete ${review.title}`}
                    onClick={() => void handleDelete(review)}
                  />
                </>
              }
              href={reviewHref(review.slug)}
              key={review.id}
              meta={
                <>
                  {review.clientName ? <span>{review.clientName}</span> : null}
                  <AdminMono>/review/{review.slug}</AdminMono>
                  <span>
                    {review.counts.screens}{" "}
                    {review.counts.screens === 1 ? "screen" : "screens"} ·{" "}
                    {review.counts.notes}{" "}
                    {review.counts.notes === 1 ? "note" : "notes"}
                  </span>
                </>
              }
              status={
                <AdminStatus tone={statusTone(review)}>
                  {listStatus(review)}
                </AdminStatus>
              }
              title={review.title}
            />
          ))}
        </AdminList>
      )}
    </AdminListPage>
  );
}
