import { Database } from "lucide-react";
import type { CmsWordsFrom } from "./elementExtras";

const LABELS = { body: "Body", text: "Words", title: "Title" } as const;

/**
 * A layer's words the CMS fills, named by their field: they come from each
 * item, so there is nothing to type here. Changed in the layer's CMS group.
 */
export function CmsWordsBound({
  from,
  titled,
}: {
  from: CmsWordsFrom;
  titled: boolean;
}) {
  const parts = (["text", "title", "body"] as const).filter((p) => from[p]);
  return parts.map((part) => (
    <div className="page-builder__field stage-cms__bound" key={part}>
      <span>{titled && part === "text" ? "Title and body" : LABELS[part]}</span>
      <p className="stage-cms__value">
        <Database aria-hidden size={13} />
        <span>From the CMS · {from[part]}</span>
      </p>
    </div>
  ));
}
