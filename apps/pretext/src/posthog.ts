import posthog from "posthog-js";

const posthogKey = import.meta.env.VITE_POSTHOG_KEY;
const posthogHost = import.meta.env.VITE_POSTHOG_HOST;

if (posthogKey && posthogHost) {
  posthog.init(posthogKey, {
    api_host: posthogHost,
    capture_exceptions: {
      capture_console_errors: false,
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
    },
    logs: {
      environment: import.meta.env.MODE,
      serviceName: "pretext-review-app",
    },
  });
} else if (import.meta.env.DEV) {
  if (!posthogKey) {
    console.error(
      new Error(
        "VITE_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_POSTHOG_KEY is configured"
      )
    );
  }

  if (!posthogHost) {
    console.error(
      new Error(
        "VITE_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_POSTHOG_HOST is configured"
      )
    );
  }
}

// The init above still runs on import. Callers get the same instance.
const client = posthog;

export default client;
