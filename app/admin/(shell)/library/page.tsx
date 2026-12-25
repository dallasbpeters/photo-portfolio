import type { Metadata } from "next";
import { Library } from "../_panels/panels";

export const metadata: Metadata = { title: "Library" };

export default function Page() {
  return <Library />;
}
