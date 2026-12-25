import type { Metadata } from "next";
import { Resumes } from "../../_panels/panels";

export const metadata: Metadata = { title: "Resumes" };

export default function Page() {
  return <Resumes />;
}
