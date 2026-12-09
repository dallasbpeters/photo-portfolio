"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markPosted, notPostedYet } from "@/app/actions";
import type { PostPlace } from "@/drafts/types";
import { DidItGoOut } from "./DidItGoOut";

/** "Did it go out?" on the Desk's list, for a draft opened to post. */
export function DeskAsk({
  id,
  opened,
  where,
}: {
  id: string;
  opened: string | null;
  where: PostPlace;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (job: () => Promise<unknown>) =>
    start(async () => {
      try {
        await job();
        setError(null);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "That didn't save.");
      }
    });
  return (
    <DidItGoOut
      busy={busy}
      error={error}
      onNotYet={() => run(() => notPostedYet(id))}
      onPosted={(url) => run(() => markPosted(id, url))}
      opened={opened}
      where={where}
    />
  );
}
