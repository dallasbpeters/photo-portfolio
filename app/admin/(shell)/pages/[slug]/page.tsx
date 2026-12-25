import type { Metadata } from "next";
import { Pages } from "../../_panels/panels";

export const metadata: Metadata = { title: "Pages" };

export default function Page() {
  return <Pages />;
}
