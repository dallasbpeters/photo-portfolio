import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  PathParamsContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import {
  Children,
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";

/**
 * A page under test, in the Next router it now runs in.
 *
 * The pages read the URL through next/navigation (lib/nextRouterCompat.tsx),
 * which reads Next's own contexts and finds nothing outside a Next app: every
 * param came back null and the pages failed on their first read. This keeps
 * the shape the tests were written in — MemoryRouter, Routes, Route — and fills
 * those contexts instead, with a router whose push and replace move the URL.
 */

type Params = Record<string, string | string[]>;

interface Place {
  go: (href: string, replace: boolean) => void;
  url: URL;
}

const PlaceContext = createContext<Place | null>(null);

const urlOf = (href: string) => new URL(href, "http://localhost");

export function MemoryRouter({
  children,
  initialEntries = ["/"],
}: {
  children: ReactNode;
  initialEntries?: string[];
}) {
  const [entries, setEntries] = useState(() =>
    initialEntries.length > 0 ? initialEntries : ["/"]
  );
  const [at, setAt] = useState(entries.length - 1);
  // One URL per address, so the search params a page reads stay the same
  // object between renders, as Next's do.
  const url = useMemo(() => urlOf(entries[at] ?? "/"), [entries, at]);

  const place = useMemo<Place>(
    () => ({
      go: (href, replace) => {
        setEntries((was) => {
          const kept = was.slice(0, at + (replace ? 0 : 1));
          return [...kept, href];
        });
        setAt((was) => (replace ? was : was + 1));
      },
      url,
    }),
    [at, url]
  );

  const router = useMemo(
    () => ({
      back: () => setAt((was) => Math.max(0, was - 1)),
      forward: () => setAt((was) => Math.min(entries.length - 1, was + 1)),
      hmrRefresh: () => undefined,
      prefetch: () => undefined,
      push: (href: string) => place.go(href, false),
      refresh: () => undefined,
      replace: (href: string) => place.go(href, true),
    }),
    [entries.length, place]
  );

  return (
    <PlaceContext.Provider value={place}>
      <AppRouterContext.Provider value={router as never}>
        <PathnameContext.Provider value={url.pathname}>
          <SearchParamsContext.Provider value={url.searchParams}>
            <PathParamsContext.Provider value={{}}>
              {children}
            </PathParamsContext.Provider>
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>
    </PlaceContext.Provider>
  );
}

/** A path pattern's params for a pathname, as react-router matched them. */
export const matchPath = (pattern: string, pathname: string): Params | null => {
  const want = pattern.split("/").filter(Boolean);
  const have = pathname.split("/").filter(Boolean);
  const params: Params = {};
  for (const [i, part] of want.entries()) {
    if (part === "*") {
      params["*"] = have.slice(i).join("/");
      return params;
    }
    const value = have[i];
    if (value === undefined) {
      return null;
    }
    if (part.startsWith(":")) {
      params[part.slice(1)] = decodeURIComponent(value);
    } else if (part !== value) {
      return null;
    }
  }
  return want.length === have.length ? params : null;
};

export function Route(_props: { element: ReactNode; path: string }): null {
  return null;
}

/** The first Route whose path matches, with its params set. */
export function Routes({ children }: { children: ReactNode }) {
  const place = useContext(PlaceContext);
  const pathname = place?.url.pathname ?? "/";
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) {
      continue;
    }
    const { element, path } = (
      child as ReactElement<{ element: ReactNode; path: string }>
    ).props;
    const params = matchPath(path, pathname);
    if (params) {
      return (
        <PathParamsContext.Provider value={params}>
          {element}
        </PathParamsContext.Provider>
      );
    }
  }
  return null;
}

/** Where the test router is now, as react-router's hook said it. */
export const useLocation = () => {
  const place = useContext(PlaceContext);
  const url = place?.url ?? urlOf("/");
  return { hash: url.hash, pathname: url.pathname, search: url.search };
};
