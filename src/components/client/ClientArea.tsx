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
import { hasMade, MadeSection } from "./MadeSection";
import "./ClientArea.css";
import { resolveLocation, type SectionId, sectionsOf } from "./clientSections";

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
const BrandLogoSelection = lazy(() =>
  import("./BrandLogoSelection").then((m) => ({
    default: m.BrandLogoSelection,
  }))
);

const LABELS: Record<SectionId, string> = {
  create: "Create",
  deliverables: "Deliverables",
  library: "Library",
  "logo-selection": "Logo selection",
  overview: "Overview",
};

const SHORTCUT_NOTES: Record<SectionId, string> = {
  create: "Use assigned recipes and picture tools.",
  deliverables: "Open social posts, slides, and stationery.",
  library: "Browse your brand assets and shared files.",
  "logo-selection": "Review logo options and share your preferences.",
  overview: "",
};

const slidesOf = (brand: ClientHome["brands"][number]) =>
  brand.decks.filter((deck) => deck.kind === "slides");

/** Every board that is one of the brand's designs already. */
const boardsOf = (brand: ClientHome["brands"][number]) =>
  new Set(brand.decks.flatMap((deck) => (deck.boardId ? [deck.boardId] : [])));

/**
 * The client's own area (/shared): a workspace overview, a unified library,
 * creation tools, and finished deliverables. The section and brand are in the
 * address, so a link to one can be kept.
 *
 * `preview` is the admin looking at one brand as its clients see it: the
 * parts that belong to a client's own account are left out.
 */
export function ClientArea({ preview = null }: { preview?: string | null }) {
  const [search, setSearch] = useSearchParams();
  // Kept while the admin moves to another brand, so the page stays drawn.
  const { data: home, error } = useSWR(
    ["client-home", preview],
    () => clientBrandsApi.home(preview),
    { keepPreviousData: true }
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
  const sections = sectionsOf(shown, brand);
  const {
    deliverable: requestedDeliverable,
    libraryView,
    section,
  } = resolveLocation(search, sections);
  const goSection = (next: SectionId) => {
    const params = new URLSearchParams(search);
    params.set("section", next);
    if (next === "deliverables" && !params.has("deliverable")) {
      params.set("deliverable", "social");
    }
    if (next === "library" && !params.has("libraryView")) {
      params.set("libraryView", "browse");
    }
    setSearch(params);
  };
  const chooseBrand = (id: string) => {
    const params = new URLSearchParams(search);
    params.set("kit", id);
    params.set("section", "overview");
    params.delete("deliverable");
    params.delete("libraryView");
    setSearch(params);
  };
  const chooseDeliverable = (id: string) => {
    const params = new URLSearchParams(search);
    params.set("section", "deliverables");
    params.set("deliverable", id);
    setSearch(params);
  };
  const chooseLibraryView = (id: string) => {
    const params = new URLSearchParams(search);
    params.set("section", "library");
    params.set("libraryView", id);
    setSearch(params);
  };

  return (
    <div className="client-area">
      <nav aria-label="Your page" className="client-area__nav">
        {sections.map((id) => (
          <button
            aria-current={id === section ? "page" : undefined}
            className={
              id === section
                ? "admin-page__section admin-page__section--current"
                : "admin-page__section"
            }
            key={id}
            onClick={() => goSection(id)}
            type="button"
          >
            {LABELS[id]}
          </button>
        ))}
        {shown.brands.length > 1 && brand ? (
          <div className="client-area__pick">
            <OptionSelect
              aria-label="Brand"
              onValueChange={chooseBrand}
              options={shown.brands.map((one) => ({
                label: brandLabel(one, shown.brands),
                value: one.id,
              }))}
              value={brand.id}
            />
          </div>
        ) : null}
        {shown.brands.length === 1 && brand ? (
          <span className="client-area__brand-name">{brand.name}</span>
        ) : null}
      </nav>
      <Suspense fallback={<PageLoader label="Loading" />}>
        <SectionBody
          brand={brand}
          deliverable={requestedDeliverable}
          kit={kit}
          libraryView={libraryView}
          onDeliverableChange={chooseDeliverable}
          onLibraryViewChange={chooseLibraryView}
          onSectionChange={goSection}
          own={preview === null}
          section={section}
          sections={sections}
        />
      </Suspense>
    </div>
  );
}

/** The section picked. One drawn from the brand kit waits for the kit. */
function SectionBody({
  brand,
  deliverable,
  libraryView,
  kit,
  own,
  section,
  sections,
  onDeliverableChange,
  onLibraryViewChange,
  onSectionChange,
}: {
  brand: ClientHome["brands"][number] | undefined;
  kit: BrandKit | undefined;
  deliverable: string;
  libraryView: string;
  /** The client's own account; not the admin looking at their page. */
  own: boolean;
  section: SectionId;
  sections: SectionId[];
  onDeliverableChange: (id: string) => void;
  onLibraryViewChange: (id: string) => void;
  onSectionChange: (id: SectionId) => void;
}) {
  if (!brand) {
    if (section === "create" && own) {
      return <ClientRecipes />;
    }
    return section === "library" ? (
      <FilesSection
        libraryView={libraryView}
        onLibraryViewChange={onLibraryViewChange}
        own={own}
      />
    ) : (
      <EmptyOverview />
    );
  }
  if (section === "library") {
    return (
      <FilesSection
        kitId={brand.id}
        libraryView={libraryView}
        onLibraryViewChange={onLibraryViewChange}
        own={own}
      />
    );
  }
  if (section === "logo-selection") {
    return <BrandLogoSelection key={brand.id} kitId={brand.id} own={own} />;
  }
  if (section === "create") {
    return (
      <div className="admin-page__member">
        <header className="client-area__head">
          <div>
            <h2 className="client-area__title">Create</h2>
            <p className="client-portal__note">
              Start with a recipe or make something with your picture tools.
              Download what you make, or save it to the Library.
            </p>
          </div>
        </header>
        {kit ? (
          <MakePictures
            key={kit.id}
            kit={kit}
            preview={own ? undefined : brand.id}
            tools={brand.tools}
          />
        ) : (
          <PageLoader label="Loading your brand" />
        )}
      </div>
    );
  }
  if (section === "deliverables") {
    return (
      <DeliverablesSection
        brand={brand}
        deliverable={deliverable}
        kit={kit}
        onChange={onDeliverableChange}
        own={own}
      />
    );
  }
  return (
    <OverviewSection
      brand={brand}
      kit={kit}
      onSectionChange={onSectionChange}
      sections={sections}
    />
  );
}

function OverviewSection({
  brand,
  kit,
  onSectionChange,
  sections,
}: {
  brand: ClientHome["brands"][number];
  kit: BrandKit | undefined;
  onSectionChange: (id: SectionId) => void;
  sections: SectionId[];
}) {
  return (
    <div className="client-area__overview">
      <section className="client-area__welcome">
        <p className="client-area__eyebrow">Your workspace</p>
        <h1 className="client-area__welcome-title">{brand.name}</h1>
        <p className="client-area__welcome-note">
          Find brand assets, make pictures, and get your finished designs.
        </p>
        <nav
          aria-label="Workspace shortcuts"
          className="client-area__shortcuts"
        >
          {sections
            .filter((id) => id !== "overview")
            .map((id) => (
              <button
                className="client-area__shortcut"
                key={id}
                onClick={() => onSectionChange(id)}
                type="button"
              >
                <span className="client-area__shortcut-title">
                  {LABELS[id]}
                </span>
                <span className="client-area__shortcut-note">
                  {SHORTCUT_NOTES[id]}
                </span>
              </button>
            ))}
        </nav>
      </section>
      {kit ? (
        <BrandSection kit={kit} />
      ) : (
        <PageLoader label="Loading your brand" />
      )}
    </div>
  );
}

function EmptyOverview() {
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <div>
          <p className="client-area__eyebrow">Your workspace</p>
          <h1 className="client-area__welcome-title">Shared with you</h1>
          <p className="client-portal__note">
            Your shared files and collections are in the Library.
          </p>
        </div>
      </header>
    </section>
  );
}

function DeliverablesSection({
  brand,
  deliverable,
  kit,
  onChange,
  own,
}: {
  brand: ClientHome["brands"][number];
  deliverable: string;
  kit: BrandKit | undefined;
  onChange: (id: string) => void;
  own: boolean;
}) {
  const items = [
    { id: "social", label: "Social" },
    ...(!own || slidesOf(brand).length > 0
      ? [{ id: "slides", label: "Slides" }]
      : []),
    { id: "stationery", label: "Cards and letterheads" },
    ...(hasMade(kit)
      ? [{ id: "made", label: "Flyers, posters and more" }]
      : []),
  ];
  const selectedId = items.some((item) => item.id === deliverable)
    ? deliverable
    : "social";

  return (
    <div className="client-area__section">
      <header className="client-area__head">
        <div>
          <h2 className="client-area__title">Deliverables</h2>
          <p className="client-portal__note">
            Finished designs, organized by the kind of work you need.
          </p>
        </div>
      </header>
      <nav aria-label="Deliverable type" className="client-area__subnav">
        {items.map((item) => (
          <button
            aria-current={item.id === selectedId ? "page" : undefined}
            className="client-area__subtab"
            key={item.id}
            onClick={() => onChange(item.id)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </nav>
      {kit ? null : <PageLoader label="Loading your brand" />}
      {kit && selectedId === "social" ? (
        <SocialSection key={kit.id} kit={kit} own={own} />
      ) : null}
      {kit && selectedId === "slides" ? (
        <DecksSection
          decks={slidesOf(brand)}
          designer={!own}
          key={brand.id}
          kit={kit}
          kitId={brand.id}
          taken={boardsOf(brand)}
        />
      ) : null}
      {kit && selectedId === "made" ? (
        <MadeSection decks={brand.decks} key={kit.id} kit={kit} own={own} />
      ) : null}
      {kit && selectedId === "stationery" ? (
        <StationerySection
          decks={brand.decks.filter(
            (deck) => deck.kind === "card" || deck.kind === "letterhead"
          )}
          designer={!own}
          key={kit.id}
          kit={kit}
        />
      ) : null}
    </div>
  );
}

/** The client's unified library: browse or review brand files and shared work. */
function FilesSection({
  kitId,
  libraryView,
  onLibraryViewChange,
  own,
}: {
  kitId?: string;
  libraryView: string;
  onLibraryViewChange: (id: string) => void;
  own: boolean;
}) {
  const [shared, setShared] = useState(0);
  return (
    <div className="admin-page__member">
      {kitId ? (
        <>
          <nav aria-label="Library view" className="client-area__subnav">
            <button
              aria-current={libraryView === "review" ? undefined : "page"}
              className="client-area__subtab"
              onClick={() => onLibraryViewChange("browse")}
              type="button"
            >
              Browse
            </button>
            <button
              aria-current={libraryView === "review" ? "page" : undefined}
              className="client-area__subtab"
              onClick={() => onLibraryViewChange("review")}
              type="button"
            >
              Review
            </button>
          </nav>
          {libraryView === "review" ? (
            <BrandBoard key={kitId} kitId={kitId} own={own} />
          ) : (
            <BrandFiles key={kitId} kitId={kitId} />
          )}
        </>
      ) : null}
      {own ? <ClientPortal onCount={setShared} /> : null}
      {own ? (
        <MemberBoards quietWhenEmpty={shared > 0 || Boolean(kitId)} />
      ) : null}
    </div>
  );
}
