import type { Metadata } from "next";
import { Models } from "../_panels/panels";

export const metadata: Metadata = { title: "Models" };

export default function Page() {
  return <Models />;
}
