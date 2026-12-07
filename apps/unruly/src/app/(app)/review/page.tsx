import { ReviewQueue } from "@/components/ReviewQueue";
import { reviewQueue } from "@/lib/data";

/** The posts authors have sent for review, for an admin to answer. */
export default async function ReviewPage() {
  return <ReviewQueue items={await reviewQueue()} />;
}
