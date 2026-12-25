import { act, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { useParams, useSearchParams } from "../../lib/nextRouterCompat";
import { MemoryRouter } from "../support/nextRouter";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The shim stands in for react-router while the pages move to Next. These
 * are the two places its behaviour differed from react-router's and broke a
 * caller: params outside a route, and the identity of the search params.
 */

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const mount = async (node: React.ReactNode) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() => {
    root?.render(node);
  });
};

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("nextRouterCompat", () => {
  it("gives empty params, not null, outside a route", async () => {
    let seen: unknown = "unset";
    const Reader = () => {
      seen = useParams();
      return null;
    };
    await mount(<Reader />);
    expect(seen).toEqual({});
  });

  it("keeps one search-params object while the address stays the same", async () => {
    const seen: URLSearchParams[] = [];
    const Reader = () => {
      const [params] = useSearchParams();
      const [tick, setTick] = useState(0);
      seen.push(params);
      useEffect(() => {
        if (tick < 2) {
          setTick(tick + 1);
        }
      }, [tick]);
      return null;
    };
    await mount(
      <MemoryRouter initialEntries={["/admin/library?q=sky"]}>
        <Reader />
      </MemoryRouter>
    );
    expect(seen.length).toBeGreaterThan(1);
    expect(seen.at(-1)?.get("q")).toBe("sky");
    expect(new Set(seen).size).toBe(1);
  });
});
