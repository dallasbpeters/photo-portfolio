"use client";

import dynamic from "next/dynamic";
import Loading from "../loading";

/*
 * The client area (app/shared/(area)), drawn in the browser: it reads the
 * sign-in token from local storage as it draws. The frame loads once; the
 * pages share one small download, and each heavy part (a canvas, the
 * picture tools) loads only when its page is opened (ClientPages.tsx).
 */

export const ClientGate = dynamic(
  () => import("@/components/client/area/ClientGate").then((m) => m.ClientGate),
  { loading: Loading, ssr: false }
);

export const SharedHomePage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then(
      (m) => m.SharedHomePage
    ),
  { ssr: false }
);

export const SharedLibraryPage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then(
      (m) => m.SharedLibraryPage
    ),
  { ssr: false }
);

export const SharedCreatePage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then(
      (m) => m.SharedCreatePage
    ),
  { ssr: false }
);

export const BrandOverviewPage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then(
      (m) => m.BrandOverviewPage
    ),
  { ssr: false }
);

export const LibraryPage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then((m) => m.LibraryPage),
  { ssr: false }
);

export const LogosPage = dynamic(
  () => import("@/components/client/area/ClientPages").then((m) => m.LogosPage),
  { ssr: false }
);

export const CreatePage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then((m) => m.CreatePage),
  { ssr: false }
);

export const DeliverablesPage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then(
      (m) => m.DeliverablesPage
    ),
  { ssr: false }
);

export const DeliverableKindPage = dynamic(
  () =>
    import("@/components/client/area/ClientPages").then(
      (m) => m.DeliverableKindPage
    ),
  { ssr: false }
);
