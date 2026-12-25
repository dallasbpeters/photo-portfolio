import type { Metadata } from "next";
import { Board } from "../../../_routes/clientPages";

export const metadata: Metadata = { title: "Canvas" };

export default function Page() {
  return <Board />;
}
