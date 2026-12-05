import { lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";
import { getAuthToken } from "../services/portfolioService";

/**
 * Agentation's feedback toolbar, on every page of the app (admin, boards,
 * builder, guides) for a signed-in user only: visitors never load it.
 *
 * It sends notes to an agentation-mcp server. That server runs on a
 * computer, not on Vercel: it keeps running and stores notes on disk.
 * VITE_AGENTATION_ENDPOINT names where it answers (a tunnel on your own
 * domain, say); without it, this computer's own server.
 */
const ENDPOINT =
  import.meta.env.VITE_AGENTATION_ENDPOINT || "http://localhost:4747";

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
  return (
    <Suspense fallback={null}>
      <Agentation endpoint={ENDPOINT} />
    </Suspense>
  );
}
