import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  type PinResult,
  type PinterestBoard,
  pinterestApi,
} from "../../services/portfolioService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

/**
 * The admin's own Pinterest, connected once: every board, secret ones too,
 * and each board's pins page by page. Nothing to paste. The token stays on
 * the server (api/pinterest/account).
 */

const errorOf = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

/** Back from Pinterest's consent page: say how it went, once. */
const useConnectOutcome = (onConnected: () => void) => {
  useEffect(() => {
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("pinterest");
    if (!outcome) {
      return;
    }
    if (outcome === "connected") {
      toast.success("Pinterest connected");
      onConnected();
    } else {
      toast.error("Pinterest did not connect. Try again.");
    }
    url.searchParams.delete("pinterest");
    window.history.replaceState(window.history.state, "", url.toString());
  }, [onConnected]);
};

function BoardPins({
  board,
  onAdd,
  onBack,
}: {
  board: PinterestBoard;
  onAdd: (pins: PinResult[]) => void;
  onBack: () => void;
}) {
  const [pins, setPins] = useState<PinResult[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (bookmark: string | null) => {
    setLoading(true);
    try {
      const page = await pinterestApi.pins(board.id, bookmark);
      setPins((was) => (bookmark ? [...was, ...page.pins] : page.pins));
      setNext(page.bookmark);
    } catch (err) {
      toast.error(errorOf(err, "Could not load the pins"));
    } finally {
      setLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: load the first page once per board
  useEffect(() => {
    void load(null);
  }, [board.id]);

  return (
    <div className="space-y-3">
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 items-center gap-1 text-2xs text-board-ink/50 uppercase tracking-micro-caps"
      >
        <button className="hover:text-board-ink" onClick={onBack} type="button">
          Boards
        </button>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="truncate text-board-ink">
          {board.name}
        </span>
      </nav>
      {pins.length > 1 ? (
        <div className="flex justify-end">
          <button
            className="text-2xs text-board-ink/70 uppercase tracking-micro hover:text-board-ink"
            onClick={() => onAdd(pins)}
            type="button"
          >
            Add all {pins.length}
          </button>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        {pins.map((pin) => (
          <button
            className="overflow-hidden rounded-control border border-board-ink/10 transition-colors hover:border-board-ink/50"
            key={pin.creditUrl}
            onClick={() => onAdd([pin])}
            type="button"
          >
            <img
              alt={pin.altText ?? "Pin"}
              className="aspect-square w-full object-cover"
              height={160}
              loading="lazy"
              src={pin.thumbUrl ?? pin.imageUrl}
              width={160}
            />
          </button>
        ))}
      </div>
      {loading ? (
        <p className="text-2xs text-board-ink/50 uppercase tracking-widest">
          Loading…
        </p>
      ) : null}
      {next && !loading ? (
        <Button
          fullWidth
          onClick={() => void load(next)}
          size="sm"
          variant="outline"
        >
          Load more
        </Button>
      ) : null}
      {loading || pins.length ? null : (
        <p className="text-2xs text-board-ink/50">This board has no pins.</p>
      )}
    </div>
  );
}

function BoardList({
  boards,
  onOpen,
}: {
  boards: PinterestBoard[];
  onOpen: (board: PinterestBoard) => void;
}) {
  const [query, setQuery] = useState("");
  const shown = boards.filter((b) =>
    b.name.toLowerCase().includes(query.trim().toLowerCase())
  );
  return (
    <div className="space-y-3">
      <Input
        aria-label="Search your boards"
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search boards"
        size="lg"
        tone="board"
        value={query}
      />
      <div className="grid grid-cols-2 gap-2">
        {shown.map((board) => (
          <button
            className="min-w-0 space-y-1 text-left"
            key={board.id}
            onClick={() => onOpen(board)}
            type="button"
          >
            <span className="block overflow-hidden rounded-control border border-board-ink/10 bg-board-ink/5 transition-colors hover:border-board-ink/50">
              {board.cover ? (
                <img
                  alt=""
                  className="aspect-square w-full object-cover"
                  height={160}
                  loading="lazy"
                  src={board.cover}
                  width={160}
                />
              ) : (
                <span className="block aspect-square w-full" />
              )}
            </span>
            <span className="block truncate text-board-ink text-xs">
              {board.name}
            </span>
            <span className="block text-2xs text-board-ink/50">
              {board.pinCount} pins{board.secret ? " · secret" : ""}
            </span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="text-2xs text-board-ink/50">No board has that name.</p>
      ) : null}
    </div>
  );
}

export function PinterestAccount({
  onAdd,
}: {
  onAdd: (pins: PinResult[]) => void;
}) {
  const status = useSWR("pinterest-status", () => pinterestApi.status());
  const connected = Boolean(status.data?.connected);
  const boards = useSWR(connected ? "pinterest-boards" : null, () =>
    pinterestApi.boards()
  );
  const [open, setOpen] = useState<PinterestBoard | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = status.mutate;
  useConnectOutcome(() => void refresh());

  const connect = async () => {
    setBusy(true);
    try {
      window.location.href = await pinterestApi.connect(
        `${window.location.pathname}${window.location.search}`
      );
    } catch (err) {
      toast.error(errorOf(err, "Could not connect to Pinterest"));
      setBusy(false);
    }
  };

  const disconnect = async () => {
    try {
      await pinterestApi.disconnect();
      setOpen(null);
      await refresh();
    } catch (err) {
      toast.error(errorOf(err, "Could not disconnect Pinterest"));
    }
  };

  if (!status.data) {
    return null;
  }
  if (!status.data.configured) {
    return (
      <p className="text-2xs text-board-ink/50 leading-relaxed">
        Pinterest is not set up yet. Add the Pinterest app keys to connect your
        account.
      </p>
    );
  }
  if (!connected) {
    return (
      <div className="space-y-2">
        <Button disabled={busy} fullWidth onClick={() => void connect()}>
          {busy ? "Opening Pinterest…" : "Connect Pinterest"}
        </Button>
        <p className="text-2xs text-board-ink/50 leading-relaxed">
          Connect once. Every board and pin on your account then shows here.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-2xs text-board-ink/50">
        <span className="truncate">
          {status.data.username ? `@${status.data.username}` : "Connected"}
          {boards.data ? ` · ${boards.data.length} boards` : ""}
        </span>
        {status.data.studio ? null : (
          <button
            className="shrink-0 uppercase tracking-micro hover:text-board-ink"
            onClick={() => void disconnect()}
            type="button"
          >
            Disconnect
          </button>
        )}
      </div>
      {open ? (
        <BoardPins board={open} onAdd={onAdd} onBack={() => setOpen(null)} />
      ) : null}
      {!open && boards.data ? (
        <BoardList boards={boards.data} onOpen={setOpen} />
      ) : null}
      {!open && boards.isLoading ? (
        <p className="text-2xs text-board-ink/50 uppercase tracking-widest">
          Loading your boards…
        </p>
      ) : null}
      {boards.error ? (
        <p className="text-2xs text-board-ink/50">
          {errorOf(boards.error, "Could not load your boards")}
        </p>
      ) : null}
    </div>
  );
}
