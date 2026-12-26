import type { Metadata } from "next";
import { SharedLibraryPage } from "../../../_routes/clientArea";

export const metadata: Metadata = { title: "Library" };

export default function Page() {
  return <SharedLibraryPage />;
}
