"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { lazy, type ReactNode, useEffect, useState } from "react";
import { isStationeryDeckKind } from "../../../config/kitDeliverables";
import { ClientPortal } from "../../admin/ClientPortal";
import { ClientRecipes } from "../../admin/ClientRecipes";
import { MemberBoards } from "../../admin/MemberBoards";
import { PageLoader } from "../../ui/PageLoader";
import { BrandBoard } from "../BrandBoard";
import { BrandFiles } from "../BrandFiles";
import { BrandSection } from "../BrandSection";
import { clientHref, legacyClientHref } from "../clientSections";
import { MadeSection } from "../MadeSection";
import { PrintSection } from "../PrintSection";
import {
  type ClientBrand,
  slidesOf,
  useClientWorkspace,
} from "./ClientWorkspace";

/**
 * The client area's pages, one per address (app/shared/(area)). Each reads
 * what the layout loaded once (useClientWorkspace), so moving between them
 * fetches nothing the client has already seen.
 */

// Each brings the board's drawing code, which the other pages never need.
const StationerySection = lazy(() =>
  import("../StationerySection").then((m) => ({ default: m.StationerySection }))
);
const DecksSection = lazy(() =>
  import("../DecksSection").then((m) => ({ default: m.DecksSection }))
);
const SocialSection = lazy(() =>
  import("../SocialSection").then((m) => ({ default: m.SocialSection }))
);
const MakePictures = lazy(() =>
  import("../MakePictures").then((m) => ({ default: m.MakePictures }))
);
const BrandLogoSelection = lazy(() =>
  import("../BrandLogoSelection").then((m) => ({
    default: m.BrandLogoSelection,
  }))
);

/** Every board that is one of the brand's designs already. */
const boardsOf = (brand: ClientBrand) =>
  new Set(brand.decks.flatMap((deck) => (deck.boardId ? [deck.boardId] : [])));

function PageHead({ note, title }: { note?: string; title: string }) {
  return (
    <header className="client-area__head">
      <div>
        <h1 className="client-area__title">{title}</h1>
        {note ? <p className="client-portal__note">{note}</p> : null}
      </div>
    </header>
  );
}

/** A page of one brand: the brand, or a word when it isn't theirs. */
function BrandPage({
  children,
}: {
  children: (brand: ClientBrand) => ReactNode;
}) {
  const { brand, brandMissing } = useClientWorkspace();
  if (brandMissing || !brand) {
    return (
      <section className="client-area__section">
        <PageHead
          note="This brand isn't shared with you, or the link is out of date."
          title="Not found"
        />
        <Link href="/shared">Go to your page</Link>
      </section>
    );
  }
  return <>{children(brand)}</>;
}

/**
 * /shared: an old `?kit=…&section=…` link goes to its page; with a brand,
 * the first brand's overview; with none, what is shared with them.
 */
export function SharedHomePage() {
  const { home } = useClientWorkspace();
  const search = useSearchParams();
  const router = useRouter();
  const legacy = legacyClientHref(new URLSearchParams(search.toString()), home);
  const first = home.brands[0]?.id;
  const target =
    legacy ??
    (first ? clientHref({ brand: first, section: "overview" }) : null);
  useEffect(() => {
    if (target && target !== "/shared") {
      router.replace(target);
    }
  }, [router, target]);
  if (target && target !== "/shared") {
    return <PageLoader label="Opening your page" />;
  }
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <div>
          <p className="client-area__eyebrow">Your workspace</p>
          <h1 className="client-area__welcome-title">Shared with you</h1>
          <p className="client-portal__note">
            Your shared files and collections are in the{" "}
            <Link href="/shared/library">Library</Link>.
          </p>
        </div>
      </header>
    </section>
  );
}

export function BrandOverviewPage() {
  const { kit } = useClientWorkspace();
  return (
    <BrandPage>
      {(brand) => (
        <div className="client-area__overview">
          <section className="client-area__welcome">
            <p className="client-area__eyebrow">Your workspace</p>
            <h1 className="client-area__welcome-title">{brand.name}</h1>
            <p className="client-area__welcome-note">
              Find brand assets, make pictures, and get your finished designs.
            </p>
          </section>
          {kit ? (
            <BrandSection kit={kit} />
          ) : (
            <PageLoader label="Loading your brand" />
          )}
        </div>
      )}
    </BrandPage>
  );
}

/** What is shared with the client in other ways: collections and boards. */
function SharedWork({ quiet }: { quiet: boolean }) {
  const { own } = useClientWorkspace();
  const [shared, setShared] = useState(0);
  return own ? (
    <>
      <ClientPortal onCount={setShared} />
      <MemberBoards quietWhenEmpty={shared > 0 || quiet} />
    </>
  ) : null;
}

export function LibraryPage({ review = false }: { review?: boolean }) {
  const { own } = useClientWorkspace();
  return (
    <BrandPage>
      {(brand) => (
        <div className="admin-page__member">
          {review ? (
            <BrandBoard key={brand.id} kitId={brand.id} own={own} />
          ) : (
            <BrandFiles key={brand.id} kitId={brand.id} />
          )}
          {review ? null : <SharedWork quiet />}
        </div>
      )}
    </BrandPage>
  );
}

/** /shared/library: a client with no brand, and what is shared with them. */
export function SharedLibraryPage() {
  return (
    <div className="admin-page__member">
      <SharedWork quiet={false} />
    </div>
  );
}

export function LogosPage() {
  const { own } = useClientWorkspace();
  return (
    <BrandPage>
      {(brand) => (
        <BrandLogoSelection key={brand.id} kitId={brand.id} own={own} />
      )}
    </BrandPage>
  );
}

export function CreatePage() {
  const { kit, own } = useClientWorkspace();
  return (
    <BrandPage>
      {(brand) => (
        <div className="admin-page__member">
          <PageHead
            note="Start with a recipe or make something with your picture tools. Download what you make, or save it to the Library."
            title="Create"
          />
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
      )}
    </BrandPage>
  );
}

/** /shared/create: a client with no brand makes from their recipes. */
export function SharedCreatePage() {
  const { own } = useClientWorkspace();
  return own ? <ClientRecipes /> : null;
}

/** The kinds of finished work, each a way in to its page. */
export function DeliverablesPage() {
  const { deliverables } = useClientWorkspace();
  return (
    <BrandPage>
      {(brand) => (
        <div className="client-area__section">
          <PageHead
            note="Finished designs, organized by the kind of work you need."
            title="Deliverables"
          />
          <ul className="client-area__kinds">
            {deliverables.map((kind) => (
              <li key={kind.id}>
                <Link
                  className="client-area__kind"
                  href={clientHref({
                    brand: brand.id,
                    deliverable: kind.id,
                    section: "deliverables",
                  })}
                >
                  <span className="client-area__kind-title">{kind.label}</span>
                  <span className="client-area__kind-note">{kind.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </BrandPage>
  );
}

export function DeliverableKindPage({ kind }: { kind: string }) {
  const { deliverables, kit, own } = useClientWorkspace();
  const found = deliverables.find((one) => one.id === kind);
  return (
    <BrandPage>
      {(brand) => {
        if (!kit) {
          return <PageLoader label="Loading your brand" />;
        }
        if (!found) {
          return (
            <section className="client-area__section">
              <PageHead
                note="There is nothing of this kind for the brand yet."
                title="Not found"
              />
              <Link
                href={clientHref({ brand: brand.id, section: "deliverables" })}
              >
                All deliverables
              </Link>
            </section>
          );
        }
        return (
          <div className="client-area__section">
            {/* Print carries its own breadcrumb, which goes deeper. */}
            {kind === "print" ? null : (
              <nav aria-label="Breadcrumb" className="client-area__crumbs">
                <Link
                  href={clientHref({
                    brand: brand.id,
                    section: "deliverables",
                  })}
                >
                  Deliverables
                </Link>
              </nav>
            )}
            {/* The other kinds carry their own heading. */}
            {kind === "made" ? (
              <PageHead note={found.note} title={found.label} />
            ) : null}
            {kind === "social" ? (
              <SocialSection key={kit.id} kit={kit} own={own} />
            ) : null}
            {kind === "slides" ? (
              <DecksSection
                decks={slidesOf(brand)}
                designer={!own}
                key={brand.id}
                kit={kit}
                kitId={brand.id}
                taken={boardsOf(brand)}
              />
            ) : null}
            {kind === "made" ? (
              <MadeSection key={kit.id} kit={kit} own={own} />
            ) : null}
            {kind === "print" ? (
              <PrintSection
                decks={brand.decks}
                deliverablesHref={clientHref({
                  brand: brand.id,
                  section: "deliverables",
                })}
                key={brand.id}
                kitId={brand.id}
              />
            ) : null}
            {kind === "stationery" ? (
              <StationerySection
                decks={brand.decks.filter((deck) =>
                  isStationeryDeckKind(deck.kind)
                )}
                designer={!own}
                key={kit.id}
                kit={kit}
              />
            ) : null}
          </div>
        );
      }}
    </BrandPage>
  );
}
