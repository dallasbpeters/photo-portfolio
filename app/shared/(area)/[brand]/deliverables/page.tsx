import type { Metadata } from "next";
import { DeliverablesPage } from "../../../../_routes/clientArea";

export const metadata: Metadata = { title: "Deliverables" };

export default function Page() {
  return <DeliverablesPage />;
}
