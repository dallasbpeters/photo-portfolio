import { layersFor } from "../../components/brandGuide/guidePages";
import type { BoardItem } from "../../types";

/**
 * A fingerprint of what a frame's print file is made from: the frame, its
 * layers, and the printer. The Mac kit sync and the client area both use it
 * (docs/plans/print-orders.md): a print file online whose fingerprint
 * matches the design is current, wherever it was made, and is used as it is.
 */

/**
 * Which printer made a file. Raise it when the print path changes what a
 * file holds: every file made by an older one is printed again, even if its
 * design has not changed. 2: the text a printed card lost (daddad5, 775fc5b).
 * 3: fingerprints read the same in the client area and the Mac sync.
 * 4: pictures lost to an empty colour profile (io/outlinePdfArgs.ts).
 */
export const PRINTED_WITH = 4;

/**
 * The value with its keys in order and its empty fields left out. Postgres
 * keeps JSON keys in its own order, and a field can come back null that was
 * never set: neither changes the design.
 */
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(canonical);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== null && v !== undefined) {
        out[key] = canonical(v);
      }
    }
    return out;
  }
  return value;
};

const sha256 = async (text: string): Promise<string> => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

/** The fingerprint of an item's print file, given its board's items. */
export const printDesignOf = (
  item: BoardItem,
  items: readonly BoardItem[]
): Promise<string> =>
  sha256(
    JSON.stringify(
      canonical({
        item,
        layers:
          item.kind === "frame"
            ? layersFor({ frame: item, items: [...items] })
            : null,
        printedWith: PRINTED_WITH,
      })
    )
  );
