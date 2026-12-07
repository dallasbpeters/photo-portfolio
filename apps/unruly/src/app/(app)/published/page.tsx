import { Published } from "@/components/Published";
import { myDrafts } from "@/lib/data";

export default async function PublishedPage() {
  return <Published drafts={await myDrafts()} />;
}
