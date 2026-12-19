import { lazy, Suspense, useState } from "react";
import { useSearchParams } from "react-router-dom";
import useSWR from "swr";
import { brandLabel, type ClientHome } from "../../../config/clientBrand";
import type { BrandKit } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { ClientPortal } from "../admin/ClientPortal";
import { ClientRecipes } from "../admin/ClientRecipes";
import { MemberBoards } from "../admin/MemberBoards";
import { OptionSelect } from "../ui/option-select";
import { PageLoader } from "../ui/PageLoader";
import { BrandBoard } from "./BrandBoard";
import { BrandFiles } from "./BrandFiles";
import { BrandSection } from "./BrandSection";
import "./ClientArea.css";

// Each brings the board's drawing code, which the other sections never need.
const StationerySection = lazy(() =>
  import("./StationerySection").then((m) => ({ default: m.StationerySection }))
);
const DecksSection = lazy(() =>
  import("./DecksSection").then((m) => ({ default: m.DecksSection }))
);

const SocialSection = lazy(() =>
  import("./SocialSection").then((m) => ({ default: m.SocialSection }))
);

const MakePictures = lazy(() =>
  import("./MakePictures").then((m) => ({ default: m.MakePictures }))
);

type SectionId =
  | "brand"
  | "create"
  | "files"
  | "library"
  | "slides"
  | "social"
  | "stationery";

const LABELS: Record<SectionId, string> = {
  brand: "Brand",
  create: "Make pictures",
  files: "Files",
  library: "Library",
  slides: "Slides",
  social: "Social",
  stationery: "Cards and letterheads",
};

/** The sections with something in them. Files always shows: it says when empty. */
const slidesOf = (brand: ClientHome["brands"][number]) =>
  brand.decks.filter((deck) => deck.kind === "slides");

/** Every board that is one of the brand's designs already. */
const boardsOf = (brand: ClientHome["brands"][number]) =>
  new Set(brand.decks.flatMap((deck) => (deck.boardId ? [deck.boardId] : [])));

const sectionsOf = (
  home: ClientHome,
  brand: ClientHome["brands"][number] | undefined,
  /** The studio looking: it makes the first deck here. */
  designer: boolean
): SectionId[] => [
  ...(brand ? (["brand", "library"] as const) : []),
  "files",
  ...(brand || home.recipes > 0 ? (["create"] as const) : []),
  ...(brand ? (["stationery", "social"] as const) : []),
  ...(brand && (designer || slidesOf(brand).length > 0)
    ? (["slides"] as const)
    : []),
];

/**
 * The client's own area (/shared): their brand, its approval board, its files, the pictures they
 * make, its cards and letterheads, and its slides. The section and the brand
 * are in the address, so a link to one can be kept.
 *
 * `preview` is the admin looking at one brand as its clients see it: the
 * parts that belong to a client's own account are left out.
 */
export function ClientArea({ preview = null }: { preview?: string | null }) {
  const [search, setSearch] = useSearchParams();
  const { data: home, error } = useSWR(["client-home", preview], () =>
    clientBrandsApi.home(preview)
  );
  const asked = search.get("kit");
  const brand = home?.brands.find((one) => one.id === asked) ?? home?.brands[0];
  const { data: kit } = useSWR(brand ? ["client-kit", brand.id] : null, () =>
    clientBrandsApi.kit(brand?.id ?? "")
  );

  if (!(home || error)) {
    return <PageLoader label="Loading your page" />;
  }
  // The brand's part is down: what is shared in other ways still shows.
  const shown: ClientHome = home ?? { brands: [], recipes: 1 };
  const sections = sectionsOf(shown, brand, preview !== null);
  const section =
    sections.find((id) => id === search.get("section")) ?? sections[0];
  const go = (next: Record<string, string>) => {
    const params = new URLSearchParams(search);
    for (const [key, value] of Object.entries(next)) {
      params.set(key, value);
    }
    setSearch(params);
  };

  return (
    <div className="client-area">
      <nav aria-label="Your page" className="client-area__nav">
        {sections.length > 1
          ? sections.map((id) => (
              <button
                aria-current={id === section ? "page" : undefined}
                className={
                  id === section
                    ? "admin-page__section admin-page__section--current"
                    : "admin-page__section"
                }
                key={id}
                onClick={() => go({ section: id })}
                type="button"
              >
                {LABELS[id]}
              </button>
            ))
          : null}
        {shown.brands.length > 1 && brand ? (
          <div className="client-area__pick">
            <OptionSelect
              aria-label="Brand"
              onValueChange={(id) => go({ kit: id })}
              options={shown.brands.map((one) => ({
                label: brandLabel(one, shown.brands),
                value: one.id,
              }))}
              value={brand.id}
            />
          </div>
        ) : null}
      </nav>
      <Suspense fallback={<PageLoader label="Loading" />}>
        <SectionBody
          brand={brand}
          kit={kit}
          own={preview === null}
          section={section}
        />
      </Suspense>
    </div>
  );
}

/** The section picked. One drawn from the brand kit waits for the kit. */
function SectionBody({
  brand,
  kit,
  own,
  section,
}: {
  brand: ClientHome["brands"][number] | undefined;
  kit: BrandKit | undefined;
  /** The client's own account; not the admin looking at their page. */
  own: boolean;
  section: SectionId | undefined;
}) {
  if (section === "files") {
    return <FilesSection kitId={brand?.id} own={own} />;
  }
  if (!brand) {
    return section === "create" && own ? <ClientRecipes /> : null;
  }
  if (section === "library") {
    return <BrandBoard key={brand.id} kitId={brand.id} own={own} />;
  }
  if (section === "slides") {
    return (
      <DecksSection
        decks={slidesOf(brand)}
        designer={!own}
        key={brand.id}
        kit={kit}
        kitId={brand.id}
        taken={boardsOf(brand)}
      />
    );
  }
  if (section === "create") {
    if (!brand) {
      return own ? <ClientRecipes /> : null;
    }
    return (
      <>
        {own ? <ClientRecipes /> : null}
        {kit ? (
          <MakePictures key={kit.id} kit={kit} tools={brand.tools} />
        ) : (
          <PageLoader label="Loading your brand" />
        )}
      </>
    );
  }
  if (!kit) {
    return <PageLoader label="Loading your brand" />;
  }
  if (section === "social") {
    return <SocialSection key={kit.id} kit={kit} own={own} />;
  }
  return section === "stationery" ? (
    <StationerySection
      decks={brand.decks.filter((deck) => deck.kind !== "slides")}
      designer={!own}
      key={kit.id}
      kit={kit}
    />
  ) : (
    <BrandSection kit={kit} />
  );
}

/** The brand's files, then the collections and boards shared with them. */
function FilesSection({
  kitId,
  own,
}: {
  kitId: string | undefined;
  /** The client's own account, whose shares these are; not a preview. */
  own: boolean;
}) {
  const [shared, setShared] = useState(0);
  return (
    <div className="admin-page__member">
      {kitId ? <BrandFiles key={kitId} kitId={kitId} /> : null}
      {own ? <ClientPortal onCount={setShared} /> : null}
      {own ? (
        <MemberBoards quietWhenEmpty={shared > 0 || Boolean(kitId)} />
      ) : null}
    </div>
  );
}
