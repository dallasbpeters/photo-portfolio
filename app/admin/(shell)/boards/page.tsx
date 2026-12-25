import type { Metadata } from "next";
import { Boards } from "../_panels/panels";

export const metadata: Metadata = { title: "Canvas" };

export default function Page() {
  return <Boards />;
}
