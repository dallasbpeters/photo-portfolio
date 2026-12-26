import type { Metadata } from "next";
import { SharedCreatePage } from "../../../_routes/clientArea";

export const metadata: Metadata = { title: "Create" };

export default function Page() {
  return <SharedCreatePage />;
}
