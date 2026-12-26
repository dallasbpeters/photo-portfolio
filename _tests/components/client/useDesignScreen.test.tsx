import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import useSWR, { SWRConfig } from "swr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDesignScreen } from "../../../components/client/useDesignScreen";
import { EMPTY_KIT } from "../../../config/brandKit";
import type { BrandKit } from "../../../services/brandKitService";

/**
 * A design saved in the frame editor shows its new look on the page at
 * once: the card's picture reads the design again (["client-deck", id]).
 */

// The real editor is large; this one only saves.
vi.mock("../../../components/client/FrameDesignScreen", () => ({
  FrameDesignScreen: ({ onSaved }: { onSaved: () => void }) => (
    <button onClick={onSaved} type="button">
      save
    </button>
  ),
}));

const kit = { id: "k1", resolvedDoc: EMPTY_KIT } as unknown as BrandKit;
let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
});

function Page({ load }: { load: () => Promise<string> }) {
  const { data } = useSWR(["client-deck", "d1"], load);
  const design = useDesignScreen(kit);
  return (
    <>
      <p data-testid="look">{data}</p>
      <button
        onClick={() => design.open({ boardId: "b1", frameId: "f1" })}
        type="button"
      >
        design
      </button>
      {design.screen}
    </>
  );
}

const wait = () => new Promise((done) => setTimeout(done, 30));
const button = (name: string) =>
  [...(host?.querySelectorAll("button") ?? [])].find(
    (b) => b.textContent === name
  );

describe("saving a design in the client area", () => {
  it("draws the design's picture again with the saved look", async () => {
    let look = "old";
    const load = vi.fn(async () => look);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(
        <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
          <Page load={load} />
        </SWRConfig>
      );
      await wait();
    });
    expect(host.querySelector("[data-testid=look]")?.textContent).toBe("old");
    await act(async () => {
      button("design")?.click();
      await wait();
    });
    look = "new";
    await act(async () => {
      button("save")?.click();
      await wait();
    });
    expect(host.querySelector("[data-testid=look]")?.textContent).toBe("new");
  });
});
