import type { Metadata } from "next";
import { People } from "../_panels/panels";

export const metadata: Metadata = { title: "People" };

export default function Page() {
  return <People />;
}
