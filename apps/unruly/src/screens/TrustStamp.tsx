import type { Trust } from "../stories/model";

/** How far to trust a story, as a stamp: red where the claim is unchecked. */

export const TRUST_NOTE: Record<Trust, string> = {
  "Independent lab":
    "Tested by someone with nothing to sell. The strongest kind of claim.",
  "Pre-print": "A research paper not yet reviewed by other researchers.",
  Reporting: "Reported by a news outlet, from sources it names.",
  "Vendor claim":
    "The company's own announcement. Look for outside numbers before you repeat it.",
};

const WARN: Trust[] = ["Vendor claim", "Pre-print"];

export function TrustStamp({ trust }: { trust: Trust }) {
  const tone = WARN.includes(trust) ? "stamp--warn" : "";
  const good = trust === "Independent lab" ? "stamp--good" : "";
  return (
    <span className={`stamp ${tone} ${good}`.trim()} title={TRUST_NOTE[trust]}>
      {trust}
    </span>
  );
}
