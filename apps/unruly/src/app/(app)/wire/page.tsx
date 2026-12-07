import { Wire } from "@/components/Wire";
import { loadBrief } from "@/stories/load";

export default async function WirePage() {
  return <Wire brief={await loadBrief()} />;
}
