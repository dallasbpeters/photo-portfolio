import type { Metadata } from "next";
import { Photos } from "../_panels/panels";

export const metadata: Metadata = { title: "Photos" };

export default function Page() {
  return <Photos />;
}
