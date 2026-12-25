import type { Metadata } from "next";
import { ReviewMerge } from "../../../_routes/clientPages";

export const metadata: Metadata = { title: "Review" };

export default function Page() {
  return <ReviewMerge />;
}
