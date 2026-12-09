import Link from "next/link";
import type { Draft } from "@/drafts/types";
import { myDrafts } from "@/lib/data";
import "@/components/Desk.css";
import { DeskAsk } from "@/components/DeskAsk";
import { Alert } from "@/components/kit/Alert";

const statusWord = (d: Draft) => {
  if (d.status === "scheduled") {
    return "Scheduled";
  }
  return d.status === "in-review" ? "In review" : "Draft";
};

/** The Desk with no story picked: the drafts in progress. */
export default async function DeskPage() {
  const open = (await myDrafts()).filter((d) => d.status !== "posted");
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">The Desk</h1>
        <p className="lede">Where one story becomes a post.</p>
      </div>
      {open.length ? (
        <ul className="desk__drafts">
          {open.map((d) => (
            <li key={d.id}>
              <Link className="desk__draft" href={`/drafts/${d.id}`}>
                <strong>{d.storyTitle}</strong>
                <span className="hint">
                  {statusWord(d)} ·{" "}
                  {new Date(d.scheduledFor ?? d.updatedAt).toLocaleDateString(
                    "en-GB"
                  )}
                </span>
              </Link>
              {d.postOpenedOn ? (
                <DeskAsk
                  id={d.id}
                  opened={d.postOpenedAt}
                  where={d.postOpenedOn}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <Alert>
          No drafts yet. <Link href="/wire">Pick a story on the Wire</Link> to
          start one.
        </Alert>
      )}
    </main>
  );
}
