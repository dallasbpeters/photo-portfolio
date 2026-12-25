import { useEffect } from "react";
import useSWR from "swr";
import { useLocation, useNavigate, useParams } from "@/lib/nextRouterCompat";
import {
  adminGuidePath,
  brandGuidePath,
  brandSocialPath,
  KIT_UUID,
  kitForSlug,
  kitSlugs,
} from "../../config/kitSlug";
import { brandKitsApi } from "../../services/brandKitService";

/**
 * The kit a guide or social page is for, from /brand/<slug> or an old
 * /admin/brand-kits/<id>/… link. An id is used as it is; a slug is looked up
 * in the kit list. Once the kit is known, the address is replaced with its
 * short one (anchor kept), so what is copied from the bar is the short link.
 */
export function useRouteKit(
  authed: boolean,
  page: "guide" | "social"
): { kitId: string | null; missing: boolean } {
  const { kitId: param = "" } = useParams<{ kitId: string }>();
  const navigate = useNavigate();
  const { hash, pathname } = useLocation();
  const { data: kits } = useSWR(authed ? ["brand-kits-slugs"] : null, () =>
    brandKitsApi.list()
  );
  const kit = kits ? kitForSlug(kits, param) : null;
  const slug = kit && kits ? (kitSlugs(kits).get(kit.id) ?? null) : null;
  useEffect(() => {
    if (!slug) {
      return;
    }
    let short = brandSocialPath(slug);
    if (page === "guide") {
      short = pathname.startsWith("/admin/")
        ? adminGuidePath(slug)
        : brandGuidePath(slug);
    }
    if (pathname !== short) {
      navigate(`${short}${hash}`, { replace: true });
    }
  }, [hash, navigate, page, pathname, slug]);
  return {
    kitId: KIT_UUID.test(param) ? param : (kit?.id ?? null),
    missing: Boolean(kits && !kit && !KIT_UUID.test(param)),
  };
}
