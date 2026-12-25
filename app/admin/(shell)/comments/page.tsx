import type { Metadata } from "next";
import { Comments } from "../_panels/panels";

export const metadata: Metadata = { title: "Comments" };

export default function Page() {
  return <Comments />;
}
