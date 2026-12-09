"use client";

import { useState, useTransition } from "react";
import { saveProfile } from "@/app/actions";
import { Alert } from "@/components/kit/Alert";
import { DAY_NAMES, type PostSlot } from "@/drafts/calendar";

/**
 * The author's regular posting times: the queue. "Add to queue" puts a
 * draft in the next one that's free, as Buffer does.
 */

const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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
      } catch {
        setError("Not saved. Try again.");
      }
    });

  const sorted = [...list].sort(
    (a, b) => a.day - b.day || a.time.localeCompare(b.time)
  );

  return (
    <section aria-label="Posting times" className="cal-panel">
      <h3 className="cal-panel__label">Posting times</h3>
      {sorted.length ? (
        <ul className="times__list">
          {sorted.map((s) => (
            <li className="times__slot" key={`${s.day}-${s.time}`}>
              {SHORT[s.day]} <span className="times__at">{s.time}</span>
              <button
                aria-label={`Remove ${DAY_NAMES[s.day]} ${s.time}`}
                className="times__remove"
                disabled={busy}
                onClick={() =>
                  save(
                    list.filter((x) => !(x.day === s.day && x.time === s.time))
                  )
                }
                type="button"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">None yet.</p>
      )}
      <div className="times__add">
        <select
          aria-label="Day"
          className="times__input"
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
          className="times__input"
          onChange={(e) => setTime(e.target.value)}
          type="time"
          value={time}
        />
        <button
          className="times__save"
          disabled={
            busy || !time || list.some((x) => x.day === day && x.time === time)
          }
          onClick={() => save([...list, { day, time }])}
          type="button"
        >
          Add
        </button>
      </div>
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </section>
  );
}
