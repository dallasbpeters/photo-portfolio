import FolderLibraryIcon from "@hugeicons-pro/core-stroke-standard/FolderLibraryIcon";
import {
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Link, useSearchParams } from "@/lib/nextRouterCompat";
import {
  type AssetChange,
  type AssetFilters,
  applyChange,
  applyFilters,
  EMPTY_FILTERS,
  filtersFromParams,
  filtersToParams,
  type LibraryAsset,
  type SavedView,
  tagCounts,
} from "../../config/assetLibrary";
import { assetLibraryApi } from "../../services/assetLibraryApi";
import { collectionsApi } from "../../services/libraryService";
import type { Collection } from "../../types";
import { Button } from "../ui/button";
import { AdminEmpty, AdminListNote, AdminListPage } from "./AdminList";
import {
  AssetBoard,
  AssetGrid,
  AssetLayoutSwitch,
  useLayoutParam,
} from "./AssetBoard";
import { AssetBulkBar } from "./AssetBulkBar";
import { AssetDetail } from "./AssetDetail";
import { AssetFilterBar } from "./AssetFilterBar";
import { AssetViews } from "./AssetViews";
import { exportAssets } from "./assetExport";
import { useConfirm } from "./ConfirmProvider";
import { LibraryShare } from "./LibraryShare";
import { useLibraryKeys } from "./useLibraryKeys";
import { useLibrarySync } from "./useLibrarySync";
import "../../styles/adminChrome.css";
import "./AssetLibrary.css";

/** How many tiles are drawn before "Show more", so a big library opens fast. */
const PAGE = 120;

/**
 * Every photo and file in the studio, in one place to find, sort out and
 * decide on: the portfolio and every collection, merged so a picture in three
 * places is one asset with one status, one set of tags and one history.
 *
 * Filters live in the address, so a filtered library is a link you can keep.
 * Saved views keep the ones you come back to.
 */
export function AssetLibrary() {
  const [params, setParams] = useSearchParams();
  const { confirm } = useConfirm();
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const openUrl = params.get("asset");
  const [board, setLayout] = useLayoutParam(params, setParams);

  const [assets, setAssets] = useState<LibraryAsset[] | null>(null);
  const [ready, setReady] = useState(true);
  const [views, setViews] = useState<SavedView[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sharing, setSharing] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [query, setQuery] = useState(filters.q);
  const anchor = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await assetLibraryApi.list();
      setAssets(result.assets);
      setReady(result.ready);
    } catch (err) {
      setAssets((current) => current ?? []);
      toast.error(
        err instanceof Error ? err.message : "Could not load the library"
      );
    }
  }, []);

  // Files added to a collection anywhere else show without a reload.
  useLibrarySync(setAssets, setCollections);

  useEffect(() => {
    void load();
    assetLibraryApi
      .views()
      .then(setViews)
      .catch(() => setViews([]));
    collectionsApi
      .list()
      .then(setCollections)
      .catch(() => setCollections([]));
  }, [load]);

  const setFilters = useCallback(
    (next: Partial<AssetFilters>) => {
      const merged = { ...filters, ...next };
      const nextParams = filtersToParams(merged);
      if (openUrl) {
        nextParams.set("asset", openUrl);
      }
      setParams(nextParams, { replace: true });
      setLimit(PAGE);
    },
    [filters, openUrl, setParams]
  );

  // Typing updates the address a beat later, so search answers on every key
  // without writing a history entry per letter.
  useEffect(() => {
    if (query === filters.q) {
      return;
    }
    const timer = setTimeout(() => setFilters({ q: query }), 150);
    return () => clearTimeout(timer);
  }, [query, filters.q, setFilters]);

  const shown = useMemo(
    () => applyFilters(assets ?? [], filters),
    [assets, filters]
  );
  const tags = useMemo(() => tagCounts(assets ?? []), [assets]);
  const knownTags = useMemo(() => tags.map(([tag]) => tag), [tags]);
  const open = useMemo(
    () => (assets ?? []).find((asset) => asset.url === openUrl) ?? null,
    [assets, openUrl]
  );

  const openAsset = (url: string | null) => {
    const next = new URLSearchParams(params);
    if (url) {
      next.set("asset", url);
    } else {
      next.delete("asset");
    }
    setParams(next, { replace: true });
  };

  const change = async (urls: string[], delta: AssetChange) => {
    if (urls.length === 0) {
      return;
    }
    const before = assets;
    const targets = new Set(urls);
    setAssets((current) =>
      (current ?? []).map((asset) =>
        targets.has(asset.url) ? applyChange(asset, delta) : asset
      )
    );
    try {
      await assetLibraryApi.update(urls, delta);
    } catch (err) {
      setAssets(before);
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  const remove = async (urls: string[]) => {
    const many = urls.length > 1;
    const ok = await confirm({
      confirmLabel: many ? `Delete ${urls.length}` : "Delete",
      description: `${many ? "They leave" : "It leaves"} the site and every collection, with the status, tags, versions and comments. Boards keep their pictures. This can't be undone.`,
      destructive: true,
      title: many ? `Delete ${urls.length} files?` : "Delete this file?",
    });
    if (!ok) {
      return;
    }
    try {
      const deleted = await assetLibraryApi.remove(urls);
      const gone = new Set(urls);
      setAssets(
        (list) => list?.filter((asset) => !gone.has(asset.url)) ?? list
      );
      setSelected(
        (current) => new Set([...current].filter((url) => !gone.has(url)))
      );
      if (openUrl && gone.has(openUrl)) {
        openAsset(null);
      }
      toast.success(`Deleted ${deleted} ${deleted === 1 ? "file" : "files"}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
      // An earlier batch may have gone through: show what is really left.
      void load();
    }
  };

  const toggle = (url: string, event: MouseEvent) => {
    const next = new Set(selected);
    if (event.shiftKey && anchor.current) {
      const order = shown.map((asset) => asset.url);
      const from = order.indexOf(anchor.current);
      const to = order.indexOf(url);
      if (from !== -1 && to !== -1) {
        for (const u of order.slice(
          Math.min(from, to),
          Math.max(from, to) + 1
        )) {
          next.add(u);
        }
        setSelected(next);
        return;
      }
    }
    if (next.has(url)) {
      next.delete(url);
    } else {
      next.add(url);
    }
    anchor.current = url;
    setSelected(next);
  };

  useLibraryKeys({
    onClear: () => setSelected(new Set()),
    onOpen: openAsset,
    openUrl,
    shown,
  });

  const onVersion = (oldUrl: string, newUrl: string) => {
    setSelected((current) => {
      if (!current.has(oldUrl)) {
        return current;
      }
      const next = new Set(current);
      next.delete(oldUrl);
      next.add(newUrl);
      return next;
    });
    const next = new URLSearchParams(params);
    next.set("asset", newUrl);
    setParams(next, { replace: true });
    void load();
  };

  const addToCollection = async (collectionId: string) => {
    const urls = [...selected];
    const byUrl = new Map((assets ?? []).map((asset) => [asset.url, asset]));
    const results = await Promise.allSettled(
      urls.map((url) => {
        const asset = byUrl.get(url);
        return collectionsApi.addItem(collectionId, {
          alt: asset?.alt,
          height: asset?.height,
          kind: asset?.kind,
          title: asset?.title,
          url,
          width: asset?.width,
        });
      })
    );
    const added = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.find((r) => r.status === "rejected");
    if (failed) {
      toast.error(
        failed.reason instanceof Error ? failed.reason.message : "Could not add"
      );
    }
    const name = collections.find((c) => c.id === collectionId)?.name;
    if (added > 0) {
      toast.success(`Added ${added} to ${name ?? "the collection"}`);
      void load();
    }
  };

  const selectedUrls = [...selected];
  const allShownSelected =
    shown.length > 0 && shown.every((asset) => selected.has(asset.url));

  const action = (
    <div className="asset-library__actions">
      {/* Skills and agents have their own page: they work across the app. */}
      <Button
        nativeButton={false}
        render={<Link to="/admin/agents" />}
        size="sm"
        variant="outline"
      >
        Skills & agents
      </Button>
      <AssetViews
        filters={filters}
        onApply={(next) => {
          setFilters(next);
          setQuery(next.q);
        }}
        onViews={setViews}
        views={views}
      />
    </div>
  );

  return (
    <AdminListPage
      action={assets && assets.length > 0 ? action : undefined}
      icon={FolderLibraryIcon}
      title="Library"
    >
      {ready ? null : (
        <AdminListNote tone="warn">
          This site's database hasn't been updated for the library yet, so
          status, tags, ratings and versions can't be saved. Run the database
          update to turn them on.
        </AdminListNote>
      )}
      {assets === null ? <AdminListNote>Loading…</AdminListNote> : null}

      {assets && assets.length === 0 ? (
        <AdminEmpty>
          Nothing here yet. Photos you upload and pictures you save to a
          collection show up here.
        </AdminEmpty>
      ) : null}

      {assets && assets.length > 0 ? (
        <AssetFilterBar
          collections={collections}
          filters={filters}
          onChange={setFilters}
          onQuery={setQuery}
          query={query}
          shown={shown.length}
          tags={tags}
          total={assets.length}
        />
      ) : null}

      {assets && assets.length > 0 && shown.length === 0 ? (
        <AdminEmpty>
          Nothing matches these filters.{" "}
          <button
            className="asset-library__clear"
            onClick={() => {
              setQuery("");
              setFilters(EMPTY_FILTERS);
            }}
            type="button"
          >
            Clear filters
          </button>
        </AdminEmpty>
      ) : null}

      {shown.length > 0 ? (
        <div
          className={
            open
              ? "asset-library__body asset-library__body--open"
              : "asset-library__body"
          }
        >
          <div className="asset-library__results">
            <AssetLayoutSwitch board={board} onChange={setLayout} />
            <label
              className="asset-library__select-all"
              htmlFor="asset-library-all"
            >
              <Checkbox
                checked={allShownSelected}
                id="asset-library-all"
                onChange={() =>
                  setSelected(
                    allShownSelected
                      ? new Set()
                      : new Set(shown.map((asset) => asset.url))
                  )
                }
              />
              Select all {shown.length}
            </label>
            {board ? (
              <AssetBoard
                assets={shown}
                onMove={(urls, status) => change(urls, { status })}
                onOpen={openAsset}
                onToggle={toggle}
                openUrl={openUrl}
                selected={selected}
              />
            ) : (
              <AssetGrid
                assets={shown}
                limit={limit}
                onMore={() => setLimit((n) => n + PAGE * 2)}
                onOpen={openAsset}
                onToggle={toggle}
                openUrl={openUrl}
                selected={selected}
              />
            )}
          </div>
          {open ? (
            <AssetDetail
              asset={open}
              key={open.url}
              knownTags={knownTags}
              onChange={(delta) => change([open.url], delta)}
              onClose={() => openAsset(null)}
              onDelete={() => void remove([open.url])}
              onOpenComments={(openComments) =>
                setAssets(
                  (list) =>
                    list?.map((a) =>
                      a.url === open.url ? { ...a, openComments } : a
                    ) ?? list
                )
              }
              onVersion={onVersion}
            />
          ) : null}
        </div>
      ) : null}

      {selected.size > 0 ? (
        <AssetBulkBar
          collections={collections}
          count={selected.size}
          knownTags={knownTags}
          onAddToCollection={addToCollection}
          onChange={(delta) => change(selectedUrls, delta)}
          onClear={() => setSelected(new Set())}
          onDelete={() => void remove(selectedUrls)}
          onExport={() =>
            exportAssets(
              (assets ?? []).filter((asset) => selected.has(asset.url))
            )
          }
          onRan={load}
          onShare={() => setSharing(true)}
          urls={selectedUrls}
        />
      ) : null}
      <LibraryShare
        assets={assets}
        collections={collections}
        onClose={() => setSharing(false)}
        onShared={load}
        open={sharing}
        selected={selected}
      />
    </AdminListPage>
  );
}
