import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import type { SetURLSearchParams } from "@/lib/nextRouterCompat";
import {
  ASSET_STATUS_LABELS,
  ASSET_STATUSES,
  type AssetStatus,
  type LibraryAsset,
} from "../../config/assetLibrary";
import { AssetTile } from "./AssetTile";
import "./AssetBoard.css";

const DRAG_TYPE = "application/x-library-assets";

/** The asset URLs a drag carries, or none when it is not ours. */
const draggedUrls = (event: DragEvent): string[] => {
  const raw = event.dataTransfer?.getData(DRAG_TYPE) ?? "";
  try {
    const urls: unknown = JSON.parse(raw);
    return Array.isArray(urls)
      ? urls.filter((u): u is string => typeof u === "string")
      : [];
  } catch {
    return [];
  }
};

interface BoardColumnProps {
  assets: LibraryAsset[];
  children: ReactNode;
  count: number;
  isOver: boolean;
  onMove: (urls: string[], status: AssetStatus) => void;
  setOver: (status: AssetStatus | null) => void;
  status: AssetStatus;
}

/**
 * One status column and its drop target. The drag listeners are attached
 * natively, so the column stays a labelled region rather than a fake control.
 */
function BoardColumn({
  assets,
  children,
  count,
  isOver,
  onMove,
  setOver,
  status,
}: BoardColumnProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const handleDragLeave = (event: DragEvent) => {
      if (!element.contains(event.relatedTarget as Node | null)) {
        setOver(null);
      }
    };
    const handleDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes(DRAG_TYPE)) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setOver(status);
      }
    };
    const handleDrop = (event: DragEvent) => {
      event.preventDefault();
      setOver(null);
      const urls = draggedUrls(event).filter((url) =>
        assets.some((a) => a.url === url && a.status !== status)
      );
      if (urls.length > 0) {
        onMove(urls, status);
      }
    };
    element.addEventListener("dragleave", handleDragLeave);
    element.addEventListener("dragover", handleDragOver);
    element.addEventListener("drop", handleDrop);
    return () => {
      element.removeEventListener("dragleave", handleDragLeave);
      element.removeEventListener("dragover", handleDragOver);
      element.removeEventListener("drop", handleDrop);
    };
  }, [assets, onMove, setOver, status]);
  return (
    <section
      aria-label={`${ASSET_STATUS_LABELS[status]}: ${count}`}
      className={
        isOver
          ? "asset-board__column asset-board__column--over"
          : "asset-board__column"
      }
      data-status={status}
      ref={ref}
    >
      {children}
    </section>
  );
}

/**
 * The library as an approval board: a column for each status, from Draft to
 * Final. Drag a card to another column to move it there; dragging a selected
 * card moves every selected one. A card opens its details as in the grid, and
 * its status can also be changed there, without dragging.
 */
export function AssetBoard({
  assets,
  onMove,
  onOpen,
  onToggle,
  openUrl,
  selected,
}: {
  assets: LibraryAsset[];
  onMove: (urls: string[], status: AssetStatus) => void;
  onOpen: (url: string) => void;
  onToggle: (url: string, event: MouseEvent) => void;
  openUrl: string | null;
  selected: Set<string>;
}) {
  const [over, setOver] = useState<AssetStatus | null>(null);
  return (
    <section aria-label="Approval board" className="asset-board">
      {ASSET_STATUSES.map((status) => {
        const column = assets.filter((asset) => asset.status === status);
        return (
          <BoardColumn
            assets={assets}
            count={column.length}
            isOver={over === status}
            key={status}
            onMove={onMove}
            setOver={setOver}
            status={status}
          >
            <header className="asset-board__head">
              <span className={`asset-status asset-status--${status}`}>
                {ASSET_STATUS_LABELS[status]}
              </span>
              <span className="asset-board__count">{column.length}</span>
            </header>
            <ul className="asset-board__cards">
              {column.map((asset) => (
                <AssetTile
                  asset={asset}
                  isOpen={asset.url === openUrl}
                  isSelected={selected.has(asset.url)}
                  key={asset.url}
                  onDragStart={(event) => {
                    const urls = selected.has(asset.url)
                      ? [...selected]
                      : [asset.url];
                    event.dataTransfer.setData(DRAG_TYPE, JSON.stringify(urls));
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onOpen={() => onOpen(asset.url)}
                  onToggle={(event) => onToggle(asset.url, event)}
                />
              ))}
            </ul>
            {column.length === 0 ? (
              <p className="asset-board__empty">Drop assets here</p>
            ) : null}
          </BoardColumn>
        );
      })}
    </section>
  );
}

/** The grid or the board, kept in the address like the filters. */
export const useLayoutParam = (
  params: URLSearchParams,
  setParams: SetURLSearchParams
): [boolean, (next: "board" | "grid") => void] => {
  const board = params.get("layout") === "board";
  const setLayout = (next: "board" | "grid") => {
    const p = new URLSearchParams(params);
    if (next === "board") {
      p.set("layout", "board");
    } else {
      p.delete("layout");
    }
    setParams(p, { replace: true });
  };
  return [board, setLayout];
};

/** Grid or approval board, above the results. */
export function AssetLayoutSwitch({
  board,
  onChange,
}: {
  board: boolean;
  onChange: (next: "board" | "grid") => void;
}) {
  return (
    <fieldset aria-label="Layout" className="asset-library__layout">
      <Button
        aria-pressed={!board}
        onClick={() => onChange("grid")}
        size="sm"
        variant={board ? "ghost" : "outline"}
      >
        Grid
      </Button>
      <Button
        aria-pressed={board}
        onClick={() => onChange("board")}
        size="sm"
        variant={board ? "outline" : "ghost"}
      >
        Approval board
      </Button>
    </fieldset>
  );
}

/** The library as a grid of tiles, a page at a time. */
export function AssetGrid({
  assets,
  limit,
  onMore,
  onOpen,
  onToggle,
  openUrl,
  selected,
}: {
  assets: LibraryAsset[];
  limit: number;
  onMore: () => void;
  onOpen: (url: string) => void;
  onToggle: (url: string, event: MouseEvent) => void;
  openUrl: string | null;
  selected: Set<string>;
}) {
  return (
    <>
      <ul className="asset-library__grid">
        {assets.slice(0, limit).map((asset) => (
          <AssetTile
            asset={asset}
            isOpen={asset.url === openUrl}
            isSelected={selected.has(asset.url)}
            key={asset.url}
            onOpen={() => onOpen(asset.url)}
            onToggle={(event) => onToggle(asset.url, event)}
          />
        ))}
      </ul>
      {assets.length > limit ? (
        <Button fullWidth onClick={onMore} variant="ghost">
          Show more ({assets.length - limit} left)
        </Button>
      ) : null}
    </>
  );
}
