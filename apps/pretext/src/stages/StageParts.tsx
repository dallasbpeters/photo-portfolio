import { type ReactNode, useEffect, useState } from "react";
import { Card } from "../kit/Card";
import { Link } from "../kit/Link";
import { Skeleton } from "../kit/Skeleton";
import { projectPath, stages } from "../navigation";
import "./StageParts.css";

/** True for `ms` after mount, or after `key` changes: stands in for a fetch. */
export function useSimulatedLoad(ms: number, key: unknown = null) {
  const [done, setDone] = useState<{ key: unknown; ms: number } | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setDone({ key, ms }), ms);
    return () => window.clearTimeout(timer);
  }, [ms, key]);
  return !(done && done.key === key && done.ms === ms);
}

/** A stack of skeleton rows, announced once as busy. */
export function SkeletonRows({
  rows = 4,
  label,
}: {
  rows?: number;
  label: string;
}) {
  const skeletonRows = Array.from({ length: rows }, (_, i) => ({
    id: `skeleton-row-${i}`,
    width: i % 2 ? "82%" : "64%",
  }));
  return (
    <div aria-busy="true" aria-live="polite" className="stage-skeleton">
      <span className="stage-skeleton__label">{label}</span>
      {skeletonRows.map((row) => (
        <div className="stage-skeleton__row" key={row.id}>
          <Skeleton height={14} width="38%" />
          <Skeleton height={12} width={row.width} />
        </div>
      ))}
    </div>
  );
}

/** Shown when a stage cannot start because an earlier one is unfinished. */
export function StageLocked({
  project,
  needs,
  children,
}: {
  project: string;
  needs: number;
  children: ReactNode;
}) {
  return (
    <Card
      footer={
        <Link href={projectPath(project, stages[needs][2])}>
          Go to {stages[needs][0]}
        </Link>
      }
      title="Not yet available"
      variant="disabled"
    >
      {children}
    </Card>
  );
}
