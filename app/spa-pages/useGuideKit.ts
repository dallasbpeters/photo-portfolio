import { useState } from "react";
import useSWR from "swr";
import { useLocation, useParams } from "@/lib/nextRouterCompat";
import { kitSlugs } from "../../config/kitSlug";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { setGuideReader } from "../../services/guideReader";
import { authStorage } from "../../services/portfolioService";
import { useRouteKit } from "./useRouteKit";

const readerOf = (param: string, authed: boolean, client: boolean) => {
  if (authed || !param) {
    return null;
  }
  return client
    ? ({ id: param, kind: "client" } as const)
    : ({ kind: "public", slug: param } as const);
};

/**
 * The kit a guide shows. At its admin address, signed in: the full, editable
 * kit, kept fresh. At its public address (/brand/<slug>), always, even
 * signed in: the read-only guide of a kit switched to public
 * (api/_lib/publicGuide.ts), exactly as a client sees it; any other kit
 * reads as not shared. In the client area (/shared/brand/<id>): the kit shared
 * with the signed-in client (api/_lib/clientBrands.ts).
 */
export function useGuideKit(): {
  authed: boolean;
  /** Read in the client area, by a client the brand is shared with. */
  client: boolean;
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
  const client = pathname.startsWith("/shared/");
  const { kitId: param = "" } = useParams<{ kitId: string }>();
  const { kitId, missing } = useRouteKit(authed, "guide");
  const adminKey = authed && kitId ? ["kit", kitId] : null;
  const publicKey =
    !authed && param ? [client ? "client-guide" : "public-guide", param] : null;
  const { data, error, mutate } = useSWR(
    adminKey ?? publicKey,
    () => {
      if (authed) {
        return brandKitsApi.get(kitId as string);
      }
      return client
        ? clientBrandsApi.kit(param)
        : brandKitsApi.publicGuide(param);
    },
    { refreshInterval: authed ? 5000 : 0, shouldRetryOnError: authed }
  );
  // A reader gets the posts' boards through the guide. Set as the page draws,
  // before the posts below it ask for their boards.
  setGuideReader(readerOf(param, authed, client));
  const { data: slug } = useSWR(
    authed && data ? ["guide-slug", data.id] : null,
    async () => kitSlugs(await brandKitsApi.list()).get(data?.id ?? "")
  );
  return {
    authed,
    client,
    error,
    kit: data,
    missing,
    mutate,
    // In the client area the admin's links have no place.
    signedIn: signedIn && !client,
    slug,
  };
}
