import { useEffect, useState } from "react";
import {
  DEFAULT_USAGE_DAYS,
  USAGE_DAY_CHOICES,
  type UsageReport,
  type UsageTotals,
} from "../../../config/usageReport";
import { usageApi } from "../../services/usageApi";
import { Button } from "../ui/button";
import {
  AdminEmpty,
  AdminList,
  AdminListHeading,
  AdminListNote,
  AdminListRow,
} from "./AdminList";

/**
 * Usage, on the Models page: the Claude tokens the canvas agent has spent, in all, by board and
 * by day, over the last 7, 30 or 90 days. Read from what each call recorded
 * (db/patches/055), so it covers this site's own database only.
 */

const count = (n: number) => n.toLocaleString("en-US");
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** The quiet line under a row: every kind of token, then the calls. */
const Tokens = ({ t }: { t: UsageTotals }) => (
  <>
    <span>{count(t.input)} in</span>
    <span>{count(t.output)} out</span>
    <span>{count(t.cacheRead)} cache read</span>
    <span>{count(t.cacheWrite)} cache write</span>
    <span>
      {count(t.calls)} {t.calls === 1 ? "call" : "calls"}
    </span>
  </>
);

const Cost = ({ cents }: { cents: number }) => (
  <span className="text-sm text-white/90 tabular-nums">{dollars(cents)}</span>
);

export function UsageSection() {
  const [days, setDays] = useState<number>(DEFAULT_USAGE_DAYS);
  const [report, setReport] = useState<UsageReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    usageApi.report(days).then(
      (next) => {
        if (alive) {
          setReport(next);
        }
      },
      (e: unknown) => {
        if (alive) {
          setError(e instanceof Error ? e.message : "Could not read usage");
        }
      }
    );
    return () => {
      alive = false;
    };
  }, [days]);

  const total = report?.total;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AdminListHeading>Usage · Claude</AdminListHeading>
        <div className="flex items-center gap-4">
          {total ? <Cost cents={total.cents} /> : null}
          <div className="flex gap-1">
            {USAGE_DAY_CHOICES.map((d) => (
              <Button
                key={d}
                onClick={() => setDays(d)}
                size="xs"
                variant={d === days ? "selected" : "ghost"}
              >
                {d} days
              </Button>
            ))}
          </div>
        </div>
      </div>
      <AdminListNote>
        Claude tokens used by the board assistant, yours and your visitors',
        priced at the model's list rates. Cache reads are prompt the assistant
        did not pay for in full a second time.
      </AdminListNote>
      {error ? <AdminListNote tone="warn">{error}</AdminListNote> : null}
      {total && total.calls === 0 && !error ? (
        <AdminEmpty>No assistant calls in the last {days} days.</AdminEmpty>
      ) : null}
      {report && total && total.calls > 0 ? (
        <>
          <AdminList>
            <AdminListRow
              meta={<Tokens t={total} />}
              status={<Cost cents={total.cents} />}
              title={`All boards, last ${days} days`}
            />
          </AdminList>
          <AdminListHeading>By board</AdminListHeading>
          <AdminList>
            {report.byBoard.map((b) => (
              <AdminListRow
                key={b.boardId}
                meta={
                  <>
                    <Tokens t={b} />
                    <span>
                      You {dollars(b.owner.cents)} · visitors{" "}
                      {dollars(b.visitors.cents)}
                    </span>
                  </>
                }
                status={<Cost cents={b.cents} />}
                title={b.title}
              />
            ))}
          </AdminList>
          <AdminListHeading>By day</AdminListHeading>
          <AdminList>
            {report.byDay.map((d) => (
              <AdminListRow
                key={d.day}
                meta={<Tokens t={d} />}
                status={<Cost cents={d.cents} />}
                title={d.day}
              />
            ))}
          </AdminList>
        </>
      ) : null}
    </section>
  );
}
