"use client";

import { useEffect } from "react";
import { isStaleChunkError, reloadOnce } from "../../lib/lazyRoute";
import posthog from "../../lib/posthog";
import { Button } from "../ui/button";
import { RouteNotice } from "./RouteNotice";

const STALE_TEXT =
  "The site was updated while it was open. Reload to get the new version.";

/** What a page that threw shows: the reason, and a way to try again. */
export function RouteErrorScreen({
  error,
  onRetry,
}: {
  error: Error;
  onRetry: () => void;
}) {
  return (
    <RouteNotice
      actions={<Button onClick={onRetry}>Reload</Button>}
      role="alert"
      text={isStaleChunkError(error) ? STALE_TEXT : error.message}
      title="This page didn't load"
    />
  );
}

/**
 * A route's error boundary (app/error.tsx). A deploy that removed the chunk
 * this tab asked for reloads once for the new build; anything else is
 * recorded and shown. Next resets it on the next navigation.
 */
export function RouteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    if (isStaleChunkError(error) && reloadOnce()) {
      return;
    }
    console.error(error);
    posthog.capture("app_crashed", { message: error.message });
  }, [error]);
  return <RouteErrorScreen error={error} onRetry={retry} />;
}
