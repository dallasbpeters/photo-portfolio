"use client";

import { useRouter } from "next/navigation";
import { useSWRConfig } from "swr";
import { reviewsApi } from "../../services/reviewService";
import { PageLoader } from "../ui/PageLoader";
import { ReviewEditor } from "./ReviewEditor";
import { REVIEWS_KEY, reviewHref } from "./ReviewsPanel";
import { useRecordPage } from "./useRecordPage";

const LIST = "/admin/reviews";

/** One review, on its own page (/admin/reviews/<slug>). */
export function ReviewEditPage({ slug }: { slug: string }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const review = useRecordPage(slug, reviewsApi.get, {
    listHref: LIST,
    what: "the review",
  });
  if (!review) {
    return <PageLoader label="Opening the review" />;
  }
  return (
    <ReviewEditor
      onClose={() => router.push(LIST)}
      onSaved={async (saved) => {
        await mutate(REVIEWS_KEY);
        // A renamed address moves the page with it, so a reload after
        // saving does not land on a 404.
        if (saved.slug !== slug) {
          router.replace(reviewHref(saved.slug));
        }
      }}
      review={review}
    />
  );
}
