import type { Metadata } from "next";
import { BrandOverviewPage } from "../../../_routes/clientArea";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <BrandOverviewPage />;
}
