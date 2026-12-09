"use client";

import { useState, useTransition } from "react";
import { saveProfile } from "@/app/actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { DAY_NAMES, type PostSlot } from "@/drafts/calendar";

/**
 * The author's regular posting times: the queue. "Add to queue" puts a
 * draft in the next one that's free, as Buffer does.
 */
export function PostingTimes({
  onSaved,
  slots,
}: {
  onSaved: () => void;
  slots: PostSlot[];
}) {
  const [list, setList] = useState(slots);
  const [day, setDay] = useState(1);
  const [time, setTime] = useState("09:00");
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const save = (next: PostSlot[]) =>
    start(async () => {
      try {
        await saveProfile({ postSlots: next });
        setList(next);
        setError(null);
        onSaved();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Not saved.");
      }
    });

  return (
    <section aria-label="Posting times" className="times">
      <h2 className="heading">Posting times</h2>
      <p className="hint">
        Your regular times to post. Add to queue fills the next free one.
      </p>
      {list.length ? (
        <ul className="times__list">
          {list.map((s) => (
            <li className="times__slot" key={`${s.day}-${s.time}`}>
              <span>
                {DAY_NAMES[s.day]} · <span className="times__at">{s.time}</span>
              </span>
              <Button
                disabled={busy}
                onClick={() => save(list.filter((x) => x !== s))}
                size="small"
                type="button"
                variant="teritiary"
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No posting times yet.</p>
      )}
      <div className="times__add">
        <select
          aria-label="Day"
          className="input input-primary"
          onChange={(e) => setDay(Number(e.target.value))}
          value={day}
        >
          {DAY_NAMES.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <input
          aria-label="Time"
          className="input input-primary"
          onChange={(e) => setTime(e.target.value)}
          type="time"
          value={time}
        />
        <Button
          disabled={busy || !time}
          onClick={() => save([...list, { day, time }])}
          size="small"
          type="button"
          variant="primary"
        >
          Add a time
        </Button>
      </div>
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </section>
  );
}
