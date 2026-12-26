import type { Metadata } from "next";
import { KitSection } from "../../_panels/panels";

export const metadata: Metadata = { title: "Brand kit" };

export default function Page() {
  return <KitSection slug="" />;
}
