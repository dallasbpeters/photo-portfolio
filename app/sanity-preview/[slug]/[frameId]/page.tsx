import type { Metadata } from "next";
import { SanityPreview } from "../../../_routes/clientPages";

export const metadata: Metadata = { title: "Preview" };

export default function Page() {
  return <SanityPreview />;
}
