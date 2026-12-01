import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import useSWR from "swr";
import { kitSlugs } from "../../config/kitSlug";
import { type BrandKit, brandKitsApi } from "../services/brandKitService";
import { authStorage } from "../services/portfolioService";
import { useRouteKit } from "./useRouteKit";

/**
 * The kit a guide shows. Signed in: the full, editable kit, kept fresh.
 * Signed out: the read-only guide of a kit switched to public
 * (api/_lib/publicGuide.ts); any other kit reads as not shared.
 */
export function useGuideKit(): {
  authed: boolean;
  /** An admin looking at the client's view (?as=client). */
  preview: boolean;
  error: unknown;
  kit: BrandKit | undefined;
  missing: boolean;
  mutate: () => Promise<unknown>;
  slug: string | undefined;
} {
  const [signedIn] = useState(() => Boolean(authStorage.getToken()));
  const { search } = useLocation();
  const preview =
    signedIn && new URLSearchParams(search).get("as") === "client";
  const authed = signedIn && !preview;
  const { kitId: param = "" } = useParams<{ kitId: string }>();
  const { kitId, missing } = useRouteKit(authed, "guide");
  const adminKey = authed && kitId ? ["kit", kitId] : null;
  const publicKey = !authed && param ? ["public-guide", param] : null;
  const { data, error, mutate } = useSWR(
    adminKey ?? publicKey,
    () =>
      authed
        ? brandKitsApi.get(kitId as string)
        : brandKitsApi.publicGuide(param),
    { refreshInterval: authed ? 5000 : 0, shouldRetryOnError: authed }
  );
  const { data: slug } = useSWR(
    authed && data ? ["guide-slug", data.id] : null,
    async () => kitSlugs(await brandKitsApi.list()).get(data?.id ?? "")
  );
  return { authed, error, kit: data, missing, mutate, preview, slug };
}
