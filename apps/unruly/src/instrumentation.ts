const POSTHOG_COOKIE = /ph_phc_.*?_posthog=([^;]+)/;

// Next.js calls onRequestError when a Server Component, Route Handler or Server Action throws.
export async function onRequestError(
  err: unknown,
  request: {
    path: string;
    method: string;
    headers: Record<string, string | string[] | undefined>;
  },
  context: { routerKind: string; routePath: string; routeType: string }
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  try {
    const { getPostHogServer } = await import("./lib/posthog-server");
    const posthog = getPostHogServer();
    if (!posthog) {
      return;
    }

    // Link the error to the browser's PostHog user when its cookie is present
    let distinctId: string | undefined;
    const cookieHeader = request.headers.cookie;
    const cookie = Array.isArray(cookieHeader)
      ? cookieHeader.join("; ")
      : cookieHeader;
    const match = cookie?.match(POSTHOG_COOKIE);
    if (match) {
      try {
        distinctId = JSON.parse(decodeURIComponent(match[1])).distinct_id;
      } catch {
        // ignore malformed cookie
      }
    }

    await posthog.captureExceptionImmediate(err, {
      distinctId,
      properties: {
        request_method: request.method,
        request_path: request.path,
        route_path: context.routePath,
        route_type: context.routeType,
        router_kind: context.routerKind,
      },
    });
  } catch {
    // Error reporting must never break the app
  }
}
