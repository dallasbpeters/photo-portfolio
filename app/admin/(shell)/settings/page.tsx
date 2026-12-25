import type { Metadata } from "next";
import { Settings } from "../_panels/panels";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <Settings />;
}
