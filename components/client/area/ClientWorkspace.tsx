"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  Suspense,
  useContext,
  useMemo,
  ViewTransition,
} from "react";
import useSWR from "swr";
import {
  brandLabel,
  type ClientHome,
  slideDecksOf,
} from "../../../config/clientBrand";
import type { BrandKit } from "../../../services/brandKitService";
import { clientBrandsApi } from "../../../services/clientBrandsApi";
import { OptionSelect } from "../../ui/option-select";
import { PageLoader } from "../../ui/PageLoader";
import {
  clientHref,
  type SectionId,
  sectionOfPath,
  sectionsOf,
} from "../clientSections";
import { hasMade } from "../MadeSection";
import "../ClientArea.css";

/**
 * The client area's frame (app/shared/(area)/layout.tsx): what is shared
 * with them, loaded once, and the menu down the side. It stays mounted as
 * the pages under it change, so moving between them only swaps the page.
 */

export type ClientBrand = ClientHome["brands"][number];

export interface DeliverableKind {
  id: string;
  label: string;
  note: string;
}

export interface ClientWorkspaceValue {
  /** The brand in the address, when there is one and it is theirs. */
  brand: ClientBrand | undefined;
  /** The brand the address names that they cannot see. */
  brandMissing: boolean;
  deliverables: DeliverableKind[];
  home: ClientHome;
  kit: BrandKit | undefined;
  /** The client's own account; not the admin looking at a brand's page. */
  own: boolean;
  sections: SectionId[];
}

const WorkspaceContext = createContext<ClientWorkspaceValue | null>(null);

export const useClientWorkspace = (): ClientWorkspaceValue => {
  const value = useContext(WorkspaceContext);
  if (!value) {
    throw new Error("useClientWorkspace is used outside the client area");
  }
  return value;
};

const LABELS: Record<SectionId, string> = {
  create: "Create",
  deliverables: "Deliverables",
  library: "Library",
  "logo-selection": "Logo selection",
  overview: "Overview",
};

/** The brand's presentations: one per canvas, all its slides. */
export const slidesOf = (
  brand: Pick<ClientBrand, "decks">
): ClientBrand["decks"] => slideDecksOf(brand.decks);

/** The kinds of finished work a brand has, in the order they are listed. */
export const deliverablesOf = (
  brand: ClientBrand,
  kit: BrandKit | undefined,
  own: boolean
): DeliverableKind[] => [
  { id: "social", label: "Social", note: "Posts sized for each platform." },
  ...(!own || slidesOf(brand).length > 0
    ? [{ id: "slides", label: "Slides", note: "Decks to present or download." }]
    : []),
  {
    id: "stationery",
    label: "Cards and letterheads",
    note: "Business cards, letterheads and envelopes, ready to print.",
  },
  {
    id: "print",
    label: "Print",
    note: "Send print files to your own printer account.",
  },
  ...(hasMade(kit)
    ? [
        {
          id: "made",
          label: "Flyers, posters and more",
          note: "Everything else made for the brand.",
        },
      ]
    : []),
];

export function ClientWorkspace({
  children,
  intro,
  preview,
}: {
  children: ReactNode;
  /** Said above every page: the admin is looking at a brand as its clients do. */
  intro?: ReactNode;
  /** The brand the admin is looking at; null for a client's own account. */
  preview: string | null;
}) {
  const params = useParams<{ brand?: string }>();
  const asked = params.brand ? decodeURIComponent(params.brand) : undefined;
  // Kept while the admin moves to another brand, so the page stays drawn.
  const { data: home, error } = useSWR(
    ["client-home", preview],
    () => clientBrandsApi.home(preview),
    { keepPreviousData: true }
  );
  const brand = asked
    ? home?.brands.find((one) => one.id === asked)
    : undefined;
  const { data: kit } = useSWR(brand ? ["client-kit", brand.id] : null, () =>
    clientBrandsApi.kit(brand?.id ?? "")
  );
  const own = preview === null;
  // The brand's part is down: what is shared in other ways still shows.
  const shown: ClientHome = home ?? { brands: [], recipes: 1 };
  const value = useMemo<ClientWorkspaceValue>(
    () => ({
      brand,
      brandMissing: Boolean(asked && home && !brand),
      deliverables: brand ? deliverablesOf(brand, kit, own) : [],
      home: shown,
      kit,
      own,
      sections: sectionsOf(shown, brand),
    }),
    [asked, brand, home, kit, own, shown]
  );
  if (!(home || error)) {
    return <PageLoader label="Loading your page" />;
  }
  return (
    <WorkspaceContext.Provider value={value}>
      <div className="client-area">
        <ClientRail />
        <div className="client-area__content">
          {intro ? <div className="client-area__intro">{intro}</div> : null}
          <PageTransition>{children}</PageTransition>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}

/** Each page eases in as the last one eases out (ClientArea.css). */
function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Suspense fallback={<PageLoader label="Loading" />}>
      <ViewTransition
        default="none"
        enter="client-page-enter"
        exit="client-page-exit"
        key={pathname}
      >
        <div className="client-area__page">{children}</div>
      </ViewTransition>
    </Suspense>
  );
}

/** Where the address is: its section, deliverable kind and library view. */
const placeOf = (pathname: string, brand: string | undefined) => {
  const parts = pathname
    .split("/")
    .filter(Boolean)
    .slice(brand ? 2 : 1);
  return {
    kind: parts[0] === "deliverables" ? parts[1] : undefined,
    review: parts[0] === "library" && parts[1] === "review",
    section: sectionOfPath(parts[0]) ?? "overview",
  };
};

function ClientRail() {
  const { brand, deliverables, home, sections } = useClientWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const here = placeOf(pathname, brand?.id);
  const link = (
    href: string,
    label: string,
    current: boolean,
    className = "client-area__link"
  ) => (
    <Link
      aria-current={current ? "page" : undefined}
      className={className}
      href={href}
      key={href}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Your page" className="admin-page__rail client-area__nav">
      {home.brands.length > 1 && brand ? (
        <div className="client-area__pick">
          <OptionSelect
            aria-label="Brand"
            onValueChange={(id) =>
              router.push(clientHref({ brand: id, section: "overview" }))
            }
            options={home.brands.map((one) => ({
              label: brandLabel(one, home.brands),
              value: one.id,
            }))}
            value={brand.id}
          />
        </div>
      ) : null}
      {home.brands.length === 1 && brand ? (
        <span className="client-area__brand-name">{brand.name}</span>
      ) : null}
      <div className="client-area__links">
        {sections.map((id) => (
          <div className="client-area__nav-group" key={id}>
            {link(
              clientHref({ brand: brand?.id, section: id }),
              LABELS[id],
              here.section === id && !here.kind && !here.review
            )}
            {id === "deliverables" && deliverables.length > 0 ? (
              <div className="client-area__sublinks">
                {deliverables.map((kind) =>
                  link(
                    clientHref({
                      brand: brand?.id,
                      deliverable: kind.id,
                      section: id,
                    }),
                    kind.label,
                    here.kind === kind.id,
                    "client-area__link client-area__link--sub"
                  )
                )}
              </div>
            ) : null}
            {id === "library" && brand ? (
              <div className="client-area__sublinks">
                {link(
                  clientHref({
                    brand: brand.id,
                    libraryView: "review",
                    section: id,
                  }),
                  "Review",
                  here.review,
                  "client-area__link client-area__link--sub"
                )}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </nav>
  );
}
