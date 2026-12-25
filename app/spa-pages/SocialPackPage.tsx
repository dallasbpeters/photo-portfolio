import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "@/lib/nextRouterCompat";
import { BrandMark, SavedSocialBrand } from "../../boards/studio/socialBrand";
import { PageLoader } from "../../components/ui/PageLoader";
import { packGroups, type SocialPack } from "../../config/socialPack";
import { socialPacksApi } from "../../services/socialPackService";
import { downloadUrl, PackCard, type PackView } from "./socialPack/PackCard";
import { PackViewer } from "./socialPack/PackViewer";
import "./SocialPackPage.css";

/**
 * A social pack, as the client opens it from the link they were sent: every
 * size of one design, grouped by platform, each shown as it will look when
 * posted (or as the plain file), each downloadable, and all of them as one
 * zip. No sign-in: the link's token is the key, and the owner can turn it off.
 *
 * Dark, like a published board: the client came to look at pictures.
 */
const dateOf = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default function SocialPackPage() {
  const { token = "" } = useParams();
  const [pack, setPack] = useState<SocialPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<PackView>("posted");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    socialPacksApi
      .get(token)
      .then((p) => {
        if (live) {
          setPack(p);
          document.title = p.title;
        }
      })
      .catch((e: unknown) => {
        if (live) {
          setError(
            e instanceof Error ? e.message : "This link isn't available"
          );
        }
      });
    return () => {
      live = false;
    };
  }, [token]);

  if (error) {
    return (
      <main className="pack-page pack-page--empty board-fixed">
        <p>{error}</p>
        <p className="pack-page__hint">
          The link may have been turned off. Ask whoever sent it for a new one.
        </p>
      </main>
    );
  }
  if (!pack) {
    return (
      <main aria-busy className="pack-page pack-page--empty board-fixed">
        <PageLoader label="Loading the social pack" />
      </main>
    );
  }

  const groups = packGroups(pack.files);
  return (
    <SavedSocialBrand.Provider value={pack.brand}>
      <main className="pack-page board-fixed">
        <header className="pack-page__bar">
          {pack.brand ? (
            <span aria-hidden className="pack-page__mark social-mock__avatar">
              <BrandMark />
            </span>
          ) : null}
          <div className="pack-page__identity">
            <h1 className="pack-page__title">{pack.title}</h1>
            <p className="pack-page__meta">
              {pack.files.length} sizes · {groups.length} platforms ·{" "}
              {dateOf(pack.createdAt)}
            </p>
          </div>
          <fieldset className="pack-page__views">
            <legend className="pack-page__legend">Show</legend>
            <button
              aria-pressed={view === "posted"}
              className="pack-page__view"
              onClick={() => setView("posted")}
              type="button"
            >
              As posted
            </button>
            <button
              aria-pressed={view === "files"}
              className="pack-page__view"
              onClick={() => setView("files")}
              type="button"
            >
              Files
            </button>
          </fieldset>
          {pack.zipUrl ? (
            <a
              className="pack-page__all"
              download
              href={downloadUrl(pack.zipUrl)}
            >
              <Download aria-hidden size={14} /> Download all
            </a>
          ) : null}
        </header>

        {pack.note ? <p className="pack-page__note">{pack.note}</p> : null}

        {groups.map((group) => {
          const files = pack.files.filter((f) => f.group === group);
          return (
            <section className="pack-page__group" key={group}>
              <h2 className="pack-page__platform">
                {group} <span>{files.length}</span>
              </h2>
              <ul className="pack-page__grid">
                {files.map((file) => (
                  <PackCard
                    file={file}
                    key={file.sizeId}
                    onOpen={() => setOpen(pack.files.indexOf(file))}
                    view={view}
                  />
                ))}
              </ul>
            </section>
          );
        })}

        {open === null ? null : (
          <PackViewer
            files={pack.files}
            index={open}
            onClose={() => setOpen(null)}
            onStep={setOpen}
          />
        )}
      </main>
    </SavedSocialBrand.Provider>
  );
}
