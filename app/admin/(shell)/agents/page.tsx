import type { Metadata } from "next";
import { Agents } from "../_panels/panels";

export const metadata: Metadata = { title: "Agents" };

export default function Page() {
  return <Agents />;
}
