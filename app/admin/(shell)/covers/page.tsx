import type { Metadata } from "next";
import { Covers } from "../_panels/panels";

export const metadata: Metadata = { title: "Covers" };

export default function Page() {
  return <Covers />;
}
