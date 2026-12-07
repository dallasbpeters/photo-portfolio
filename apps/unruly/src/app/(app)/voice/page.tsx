import { Voice } from "@/components/Voice";
import { myProfile } from "@/lib/data";

export default async function VoicePage() {
  return <Voice profile={await myProfile()} />;
}
