import type { BrandKitDoc } from "../../../config/brandKit.js";

/** The brand guide's References: decisions and feedback, newest first as the kit holds them. */

export function ReferenceSection({ doc }: { doc: BrandKitDoc }) {
  if (doc.references.length === 0) {
    return (
      <p className="guide-empty">
        No references yet. Add decisions and feedback in the kit.
      </p>
    );
  }
  return (
    <ol className="guide-refs">
      {doc.references.map((ref) => (
        <li key={ref.id}>
          <time>{ref.date}</time>
          <div>
            <h3>{ref.title || "Untitled"}</h3>
            <p>{ref.body}</p>
            {ref.source ? <small>{ref.source}</small> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
