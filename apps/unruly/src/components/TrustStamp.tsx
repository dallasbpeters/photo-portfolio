import type { Trust } from "@/stories/model";

/** How far to trust a story, as a stamp: red where the claim is unchecked. */

export const TRUST_NOTE: Record<Trust, string> = {
  "Independent lab":
    "Tested by someone with nothing to sell. The strongest kind of claim.",
  "Pre-print": "A research paper not yet reviewed by other researchers.",
  Reporting: "Reported by a news outlet, from sources it names.",
  "Vendor claim":
    "The company's own announcement. Look for outside numbers before you repeat it.",
};

/** What a story nobody has assessed is called, and what it means. */
export const NOT_ASSESSED = "Not assessed";
const NOT_ASSESSED_NOTE =
  "Nobody has assessed who is making this claim yet. Read the source before you repeat it.";

export const trustNote = (trust: Trust | null) =>
  trust ? TRUST_NOTE[trust] : NOT_ASSESSED_NOTE;

export const trustLabel = (trust: Trust | null) => trust ?? NOT_ASSESSED;

const WARN: Trust[] = ["Vendor claim", "Pre-print"];

export function TrustStamp({ trust }: { trust: Trust | null }) {
  const tone = trust && WARN.includes(trust) ? "stamp--warn" : "";
  const good = trust === "Independent lab" ? "stamp--good" : "";
  return (
    <span className={`stamp ${tone} ${good}`.trim()} title={trustNote(trust)}>
      {trustLabel(trust)}
    </span>
  );
}
