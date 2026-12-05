import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import useSWR from "swr";
import { kitSlugs } from "../../config/kitSlug";
import { type BrandKit, brandKitsApi } from "../services/brandKitService";
import { authStorage } from "../services/portfolioService";
import { setPublicGuide } from "../services/socialPostService";
import { useRouteKit } from "./useRouteKit";

/**
 * The kit a guide shows. At its admin address, signed in: the full, editable
 * kit, kept fresh. At its public address (/brand/<slug>), always, even
 * signed in: the read-only guide of a kit switched to public
 * (api/_lib/publicGuide.ts), exactly as a client sees it; any other kit
 * reads as not shared.
 */
export function useGuideKit(): {
  authed: boolean;
  /** Signed in, wherever: an admin looking at the client view. */
  signedIn: boolean;
  error: unknown;
  kit: BrandKit | undefined;
  missing: boolean;
  mutate: () => Promise<unknown>;
  slug: string | undefined;
} {
  const [signedIn] = useState(() => Boolean(authStorage.getToken()));
  const { pathname } = useLocation();
  const authed = signedIn && pathname.startsWith("/admin/");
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
  // A reader with no sign-in gets the posts' boards through the guide. Set
  // as the page draws, before the posts below it ask for their boards.
  setPublicGuide(signedIn || !param ? null : param);
  const { data: slug } = useSWR(
    authed && data ? ["guide-slug", data.id] : null,
    async () => kitSlugs(await brandKitsApi.list()).get(data?.id ?? "")
  );
  return { authed, error, kit: data, missing, mutate, signedIn, slug };
}
