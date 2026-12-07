import { useState } from "react";
import { type DraftStatus, deleteDraft, useDrafts } from "../drafts/store";
import { hrefOf } from "../route";
import "./Pages.css";

/** Each person's own history: what went out and when, and what is still open. */

const SHOWS: { label: string; statuses: DraftStatus[] }[] = [
  { label: "Posted", statuses: ["posted"] },
  { label: "In review", statuses: ["in-review"] },
  { label: "Drafts", statuses: ["draft", "scheduled"] },
];

const when = (iso: string | undefined) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
      }).format(new Date(iso))
    : "";

export function Published() {
  const drafts = useDrafts();
  const [shown, setShown] = useState(0);
  const show = SHOWS[shown] ?? SHOWS[0];
  const listed = drafts.filter((d) => show?.statuses.includes(d.status));
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Published</h1>
        <p className="lede">What went out, and when. And what's still open.</p>
      </div>
      <div aria-label="Show" className="tabs" role="tablist">
        {SHOWS.map((s, i) => (
          <button
            aria-selected={shown === i}
            className="tab"
            key={s.label}
            onClick={() => setShown(i)}
            role="tab"
            type="button"
          >
            {s.label}
            <span className="tab__count">
              {drafts.filter((d) => s.statuses.includes(d.status)).length}
            </span>
          </button>
        ))}
      </div>
      {listed.length ? (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Post</th>
              <th scope="col">From</th>
              <th scope="col">
                {show?.label === "Posted" ? "Posted" : "Last edit"}
              </th>
              <th scope="col">
                <span className="sr">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {listed.map((d) => (
              <tr key={d.id}>
                <td className="table__post">{d.text.split("\n")[0]}</td>
                <td className="hint">{d.storyTitle}</td>
                <td className="table__date">
                  {when(d.postedAt ?? d.updatedAt)}
                </td>
                <td>
                  <div className="actions actions--end">
                    <a
                      className="button"
                      href={hrefOf({ draftId: d.id, screen: "draft" })}
                    >
                      Open
                    </a>
                    {d.status === "posted" ? null : (
                      <button
                        className="button button--quiet"
                        onClick={() => deleteDraft(d.id)}
                        type="button"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="notice">
          Nothing here yet. <a href="#/wire">Start from a story on the Wire.</a>
        </p>
      )}
    </main>
  );
}
