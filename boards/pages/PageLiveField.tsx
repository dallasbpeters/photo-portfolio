import { useState } from "react";
import { toast } from "sonner";
import { livePath } from "../../app/spa-pages/LiveSitePage";
import type { PageRoute } from "../../config/pageRoute";
import { liveSiteApi } from "../../services/liveSiteService";
import { useCmsBoardId } from "./cms/SiteCms";
import { PageField, PageSelect } from "./PageFields";

/**
 * Whether a website page is public, at /s/<site>/<page>/ (the home page at
 * /s/<site>/). Going live gives the board its site address if it has none.
 */
const SCHEME = /^https?:\/\//;

export function PageLiveField({
  route,
  save,
}: {
  route: PageRoute;
  save: (route: PageRoute) => void;
}) {
  const boardId = useCmsBoardId();
  const [busy, setBusy] = useState(false);
  const goLive = async (live: boolean) => {
    if (!live) {
      save({ ...route, live: false });
      return;
    }
    if (!boardId) {
      toast.error("Save the board first");
      return;
    }
    setBusy(true);
    try {
      const site = await liveSiteApi.address(boardId);
      save({ ...route, live: true, site });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't go live");
    } finally {
      setBusy(false);
    }
  };
  const href =
    route.live && route.site
      ? `${window.location.origin}${livePath(route.site, route.slug, route.home)}`
      : null;
  return (
    <>
      <PageSelect
        label="Live"
        onChange={(value) => {
          if (!busy) {
            goLive(value === "yes");
          }
        }}
        options={[
          { label: "Off (private)", value: "no" },
          { label: "On (public)", value: "yes" },
        ]}
        value={route.live ? "yes" : "no"}
      />
      {href ? (
        <PageField label="Live address">
          <a href={href} rel="noopener" target="_blank">
            {href.replace(SCHEME, "")}
          </a>
        </PageField>
      ) : null}
    </>
  );
}
