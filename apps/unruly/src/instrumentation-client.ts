import posthog from "posthog-js";

// Leave missing tokens unset and leave the client uninitialized rather than passing an empty or placeholder key.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

if (token) {
  posthog.init(token, {
    api_host: "/ingest",
    // Captures unhandled exceptions for Error Tracking
    capture_exceptions: true,
    debug: process.env.NODE_ENV === "development",
    defaults: "2026-08-30",
    // Sends X-POSTHOG-DISTINCT-ID / X-POSTHOG-SESSION-ID to this app's own
    // server routes so server-side captures can join the same person.
    tracing_headers: [window.location.hostname],
    // The PostHog app for your region
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes("eu.")
      ? "https://eu.posthog.com"
      : "https://us.posthog.com",
  });
} else if (process.env.NODE_ENV === "development") {
  console.error(
    "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured"
  );
}
