import { PostHog } from "posthog-node";

let posthogServer: PostHog | null = null;

// Returns null when PostHog is not configured, so callers never break the app.
export function getPostHogServer(): PostHog | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured"
      );
    }
    return null;
  }
  posthogServer ??= new PostHog(token, {
    // Uncaught exceptions and unhandled promise rejections, on the Node.js runtime only
    enableExceptionAutocapture: process.env.NEXT_RUNTIME === "nodejs",
    fetchRetryCount: 0,
    flushAt: 1,
    flushInterval: 0,
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    requestTimeout: 2000,
  });
  return posthogServer;
}

/**
 * Captures a server-side event for `distinctId` and waits briefly for the send
 * (request handlers are short-lived). Never throws: analytics must not fail
 * the action that called it.
 */
export async function captureServerEvent(
  distinctId: string,
  event: string,
  properties: Record<string, unknown> = {}
): Promise<void> {
  try {
    const posthog = getPostHogServer();
    if (!posthog) {
      return;
    }
    let sessionId: string | null = null;
    try {
      // Sent by posthog-js (tracing_headers) on this app's own requests
      const { headers } = await import("next/headers");
      sessionId = (await headers()).get("x-posthog-session-id");
    } catch {
      // Not inside a request (or no header): capture without a session
    }
    posthog.capture({
      distinctId,
      event,
      properties: sessionId
        ? { ...properties, $session_id: sessionId }
        : properties,
    });
    await posthog.flush().catch(() => undefined);
  } catch {
    // Analytics never breaks the app
  }
}
