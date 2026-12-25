import { PageLoader } from "../components/ui/PageLoader";
import "./loading.css";

/**
 * While a route loads: the site's own background, and a ring only if the
 * wait is long enough to notice. A spinner that flashes for 80ms reads worse
 * than nothing.
 */
export default function Loading() {
  return (
    <div className="route-loading__screen">
      <PageLoader delay={300} />
    </div>
  );
}
