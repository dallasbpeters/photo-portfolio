"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * One record for its own editor page (/admin/<section>/<slug>): loaded
 * fresh each visit, never from a cache. An editor starts from what it is
 * given, so an old copy from an earlier visit could be saved over newer
 * work. A record that can't be had goes back to the list, with why.
 *
 * Null until the record for this slug has landed.
 */
export const useRecordPage = <T extends { slug: string }>(
  slug: string,
  load: (slug: string) => Promise<T>,
  { listHref, what }: { listHref: string; what: string }
): T | null => {
  // Read when it is needed, not watched: a new router object must not
  // load the record again.
  const nav = useRouter();
  const router = useRef(nav);
  router.current = nav;
  const [record, setRecord] = useState<T | null>(null);
  useEffect(() => {
    let live = true;
    load(slug).then(
      (found) => live && setRecord(found),
      (err: unknown) => {
        if (live) {
          toast.error(
            err instanceof Error ? err.message : `Could not open ${what}`
          );
          router.current.replace(listHref);
        }
      }
    );
    return () => {
      live = false;
    };
  }, [listHref, load, slug, what]);
  return record?.slug === slug ? record : null;
};
