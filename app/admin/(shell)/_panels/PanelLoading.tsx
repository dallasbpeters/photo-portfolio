import { PageLoader } from "@/components/ui/PageLoader";
import "./PanelLoading.css";

/** A panel on its way: a ring in the panel's place, only if the wait shows. */
export function PanelLoading() {
  return (
    <div className="admin-panel-loading__ring">
      <PageLoader delay={300} />
    </div>
  );
}
