import { Component, type ErrorInfo, type ReactNode } from "react";
import { isStaleChunkError, reloadOnce } from "../lib/lazyRoute";
import posthog from "../lib/posthog";
import { Button } from "./ui/button";

/**
 * The app's last guard: anything that throws while drawing lands here,
 * rather than unmounting the whole app to a blank page.
 *
 * A deploy deletes the last build's chunks, and a window left open across
 * one (the desktop app's, above all) then asks for a chunk that is gone,
 * from a lazy piece no route guard covers. That reloads once for the
 * current build. Anything else, or the same again straight after a reload,
 * is shown with what went wrong and a way to reload.
 *
 * A class, because React catches render errors only in one.
 */
export class AppErrorBoundary extends Component<
  { children: ReactNode; reload?: () => void },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isStaleChunkError(error) && reloadOnce(this.props.reload)) {
      return;
    }
    console.error(error, info.componentStack);
    posthog.capture("app_crashed", { message: error.message });
  }

  render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }
    const reload = this.props.reload ?? (() => window.location.reload());
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="grid max-w-md gap-3 text-foreground" role="alert">
          <h1 className="font-medium text-lg">This page didn't load</h1>
          <p className="text-muted-foreground text-sm">
            {isStaleChunkError(error)
              ? "The site was updated while it was open. Reload to get the new version."
              : error.message}
          </p>
          <div>
            <Button onClick={reload}>Reload</Button>
          </div>
        </div>
      </div>
    );
  }
}
