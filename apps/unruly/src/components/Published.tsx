"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteDraft, markPosted } from "@/app/actions";
import type { Draft, DraftStatus } from "@/drafts/types";
import "./Pages.css";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";

/** Each person's own history: what went out and when, and what is still open. */

const SHOWS: { label: string; statuses: DraftStatus[] }[] = [
  { label: "Posted", statuses: ["posted"] },
  { label: "Scheduled", statuses: ["scheduled"] },
  { label: "In review", statuses: ["in-review"] },
  { label: "Drafts", statuses: ["draft"] },
];

const when = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
      }).format(new Date(iso))
    : "";

export function Published({ drafts }: { drafts: Draft[] }) {
  const [, startDeleting] = useTransition();
  const [shown, setShown] = useState(0);
  const show = SHOWS[shown] ?? SHOWS[0];
  const listed = drafts.filter((d) => show?.statuses.includes(d.status));
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Published</h1>
        <p className="lede">What went out, and when. And what's still open.</p>
      </div>
      <nav aria-label="Show" className="tabs-primary">
        {SHOWS.map((s, i) => (
          <button
            aria-current={shown === i ? "page" : undefined}
            className="tabs-primary__tab"
            key={s.label}
            onClick={() => setShown(i)}
            type="button"
          >
            {s.label} (
            {drafts.filter((d) => s.statuses.includes(d.status)).length})
          </button>
        ))}
      </nav>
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
                    {d.postUrl ? (
                      <Button
                        href={d.postUrl}
                        rel="noopener"
                        target="_blank"
                        variant="teritiary"
                      >
                        View post
                      </Button>
                    ) : null}
                    <Button href={`/drafts/${d.id}`} variant="teritiary">
                      Open
                    </Button>
                    {d.status === "posted" ||
                    d.status === "scheduled" ? null : (
                      <Button
                        onClick={() =>
                          startDeleting(async () => {
                            await markPosted(d.id);
                          })
                        }
                        type="button"
                        variant="teritiary"
                      >
                        Mark posted
                      </Button>
                    )}
                    {d.status === "posted" ||
                    d.status === "scheduled" ? null : (
                      <Button
                        onClick={() => startDeleting(() => deleteDraft(d.id))}
                        type="button"
                        variant="teritiary"
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Alert>
          Nothing here yet.{" "}
          <Link href="/wire">Start from a story on the Wire.</Link>
        </Alert>
      )}
    </main>
  );
}
