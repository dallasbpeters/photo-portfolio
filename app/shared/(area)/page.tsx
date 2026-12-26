import type { Metadata } from "next";
import { SharedHomePage } from "../../_routes/clientArea";

export const metadata: Metadata = { title: { absolute: "Your work" } };

export default function Page() {
  return <SharedHomePage />;
}
