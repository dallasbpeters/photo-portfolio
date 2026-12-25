"use client";

import "../index.css";
import { RouteError } from "../components/route/RouteError";

/**
 * For an error in the root layout itself, which app/error.tsx sits inside and
 * so cannot catch. It replaces the whole document, so it brings its own.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <title>This page didn't load</title>
        <RouteError error={error} retry={retry} />
      </body>
    </html>
  );
}
