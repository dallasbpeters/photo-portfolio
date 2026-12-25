import type { Metadata } from "next";
import { Resume } from "../../_routes/clientPages";

export const metadata: Metadata = { title: "Resume" };

export default function Page() {
  return <Resume />;
}
