import type { Metadata } from "next";
import { Proposals } from "../../_panels/panels";

export const metadata: Metadata = { title: "Proposals" };

export default function Page() {
  return <Proposals />;
}
