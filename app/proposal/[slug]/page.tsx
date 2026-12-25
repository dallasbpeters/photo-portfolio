import type { Metadata } from "next";
import { Proposal } from "../../_routes/clientPages";

export const metadata: Metadata = { title: "Proposal" };

export default function Page() {
  return <Proposal />;
}
