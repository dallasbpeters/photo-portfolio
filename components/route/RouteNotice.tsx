import type { ReactNode } from "react";
import "./RouteNotice.css";

/** A page-sized notice: what happened, and what to do about it. */
export function RouteNotice({
  actions,
  role,
  text,
  title,
}: {
  actions?: ReactNode;
  role?: "alert" | "status";
  text: ReactNode;
  title: string;
}) {
  return (
    <main className="route-notice">
      <div className="route-notice__body" role={role}>
        <h1 className="route-notice__title">{title}</h1>
        <p className="route-notice__text">{text}</p>
        {actions ? (
          <div className="route-notice__actions">{actions}</div>
        ) : null}
      </div>
    </main>
  );
}
