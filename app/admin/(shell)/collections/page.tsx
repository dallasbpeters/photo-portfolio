import type { Metadata } from "next";
import { Collections } from "../_panels/panels";

export const metadata: Metadata = { title: "Collections" };

export default function Page() {
  return <Collections />;
}
