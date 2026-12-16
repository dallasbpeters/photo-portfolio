import { type MouseEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  ASSET_STATUS_LABELS,
  ASSET_STATUSES,
  type AssetStatus,
  isAssetStatus,
  type LibraryAsset,
} from "../../../config/assetLibrary";
import type { BrandFile } from "../../../config/clientBrand";
import type { PortalAsset } from "../../../config/clientPortal";
import { assetLibraryApi } from "../../services/assetLibraryApi";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { portalCommentsApi } from "../../services/clientPortalApi";
import { AssetBoard } from "../admin/AssetBoard";
import { AssetReview } from "../admin/ClientPortal";
import { Dialog, DialogContent } from "../ui/dialog";
import { OptionSelect } from "../ui/option-select";
import { fileNameOf } from "./fileNameOf";
import "../admin/AssetLibrary.css";

/** A file as the Library's board shows it, with nothing of the studio's own. */
const toAsset = (file: BrandFile): LibraryAsset => ({
  alt: null,
  colors: [],
  createdAt: "",
  description: null,
  height: file.height,
  kind: file.kind,
  lqip: null,
  notes: null,
  openComments: file.openComments,
  places: [],
  rating: null,
  status: file.status,
  tags: [],
  title: fileNameOf(file),
  updatedAt: null,
  url: file.url,
  versions: 1,
  width: file.width,
});

const STATUS_OPTIONS = ASSET_STATUSES.map((value) => ({
  label: ASSET_STATUS_LABELS[value],
  value,
}));

const NONE: BrandFile[] = [];

/**
 * The Library's approval board, with this brand's files only: drag a file to
 * another column, or open it to comment, approve it or ask for changes.
 */
export function BrandBoard({
  kitId,
  own,
}: {
  kitId: string;
  /** The client's own page; not the admin looking at it. */
  own: boolean;
}) {
  const {
    data,
    error,
    mutate: refresh,
  } = useSWR(["client-brand-files", kitId], () => clientBrandsApi.files(kitId));
  const files = data ?? NONE;
  const assets = useMemo(() => files.map(toAsset), [files]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openUrl, setOpenUrl] = useState<string | null>(null);
  const open = files.find((file) => file.url === openUrl);

  const patch = (urls: string[], change: Partial<BrandFile>) =>
    refresh(
      files.map((file) =>
        urls.includes(file.url) ? { ...file, ...change } : file
      ),
      { revalidate: false }
    );

  const move = async (urls: string[], status: AssetStatus) => {
    await patch(urls, { status });
    try {
      await clientBrandsApi.move(kitId, urls, status);
      setSelected(new Set());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not move it");
      await refresh();
    }
  };

  const toggle = (url: string, event: MouseEvent) => {
    event.stopPropagation();
    setSelected((was) => {
      const next = new Set(was);
      if (!next.delete(url)) {
        next.add(url);
      }
      return next;
    });
  };

  const onReview = ({ openComments, status }: Partial<PortalAsset>) => {
    if (open) {
      void patch([open.url], {
        openComments: openComments ?? open.openComments,
        status: status ?? open.status,
      });
    }
  };

  let note = "Loading the files…";
  if (error) {
    note = "The files couldn't be loaded.";
  } else if (data) {
    note =
      data.length === 0
        ? "No files yet."
        : "Drag a file to another column, or open it to comment or approve.";
  }
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">Library</h2>
        <p className="client-portal__note">{note}</p>
      </header>
      {files.length > 0 ? (
        <AssetBoard
          assets={assets}
          onMove={(urls, status) => void move(urls, status)}
          onOpen={setOpenUrl}
          onToggle={toggle}
          openUrl={openUrl}
          selected={selected}
        />
      ) : null}
      <Dialog
        onOpenChange={(next) => (next ? undefined : setOpenUrl(null))}
        open={open !== undefined}
      >
        <DialogContent layout="form" size="lg">
          {open ? (
            <AssetReview
              asset={{ ...open, id: open.url, title: fileNameOf(open) }}
              canAnswer={own}
              commentsApi={own ? portalCommentsApi : assetLibraryApi}
              key={open.url}
              onChange={onReview}
              words={ASSET_STATUS_LABELS}
            >
              <OptionSelect
                aria-label="Column"
                onValueChange={(next) => {
                  if (isAssetStatus(next)) {
                    void move([open.url], next);
                  }
                }}
                options={STATUS_OPTIONS}
                value={open.status}
              />
            </AssetReview>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
