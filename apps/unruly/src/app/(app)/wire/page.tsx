import { Wire } from "@/components/Wire";
import { myBrief } from "@/stories/load";

export default async function WirePage() {
  return <Wire brief={await myBrief()} />;
}
