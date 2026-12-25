import { lazy, Suspense } from "react";
import { useLocation } from "@/lib/nextRouterCompat";
import { getAuthToken } from "../services/portfolioService";

/**
 * Agentation's feedback toolbar, on every page of the app (admin, boards,
 * builder, guides) for a signed-in user only: visitors never load it.
 *
 * It sends notes to an agentation-mcp server. That server runs on a
 * computer, not on Vercel: it keeps running and stores notes on disk.
 * VITE_AGENTATION_ENDPOINT names where it answers (a tunnel on your own
 * domain, say); without it, this computer's own server.
 *
 * On the live site with no endpoint set, the toolbar is off unless it is
 * turned on in this browser (`localStorage.agentation = "on"`). It checks
 * its server's health over and over; from a public page to localhost that
 * is refused (CORS and the browser's private-network rules), and every
 * refusal was an error in the console, thousands an hour.
 */
const CONFIGURED = process.env.NEXT_PUBLIC_AGENTATION_ENDPOINT;
const ENDPOINT = CONFIGURED || "http://localhost:4747";

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/;

/** Whether the toolbar has a server it can reach from this page. */
export const agentationReachable = (
  hostname: string,
  configured: string | undefined,
  turnedOn: string | null
): boolean =>
  Boolean(configured) || LOCAL_HOST.test(hostname) || turnedOn === "on";

const turnedOnHere = (): string | null => {
  try {
    return localStorage.getItem("agentation");
  } catch {
    return null;
  }
};

const Agentation = lazy(() =>
  import("agentation").then((m) => ({ default: m.Agentation }))
);

export function AgentationTool() {
  // Read on every page change (the router draws this again): signing in
  // or out moves the page.
  useLocation();
  if (!getAuthToken()) {
    return null;
  }
  if (
    !agentationReachable(window.location.hostname, CONFIGURED, turnedOnHere())
  ) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <Agentation endpoint={ENDPOINT} />
    </Suspense>
  );
}
