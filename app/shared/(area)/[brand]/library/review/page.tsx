import type { Metadata } from "next";
import { LibraryPage } from "../../../../../_routes/clientArea";

export const metadata: Metadata = { title: "Review" };

export default function Page() {
  return <LibraryPage review />;
}
