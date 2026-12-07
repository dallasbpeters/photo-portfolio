import { useEffect, useState } from "react";

/**
 * The screen, from the address after the #: #/wire, #/desk/<story id>,
 * #/draft/<draft id>, #/published, #/voice. A hash, so the app needs no
 * server to route and any address can be bookmarked or shared.
 */

export type Route =
  | { screen: "wire" }
  | { screen: "desk"; storyId: string | null }
  | { screen: "draft"; draftId: string }
  | { screen: "published" }
  | { screen: "voice" };

const HASH_START = /^#\/?/;

export const routeOf = (hash: string): Route => {
  const [screen = "", id = ""] = hash.replace(HASH_START, "").split("/");
  const value = decodeURIComponent(id);
  switch (screen) {
    case "desk":
      return { screen: "desk", storyId: value || null };
    case "draft":
      return value
        ? { draftId: value, screen: "draft" }
        : { screen: "published" };
    case "published":
      return { screen: "published" };
    case "voice":
      return { screen: "voice" };
    default:
      return { screen: "wire" };
  }
};

export const hrefOf = (route: Route): string => {
  switch (route.screen) {
    case "desk":
      return route.storyId
        ? `#/desk/${encodeURIComponent(route.storyId)}`
        : "#/desk";
    case "draft":
      return `#/draft/${encodeURIComponent(route.draftId)}`;
    default:
      return `#/${route.screen}`;
  }
};

export const go = (route: Route) => {
  window.location.hash = hrefOf(route);
};

export const useRoute = (): Route => {
  const [route, setRoute] = useState(() => routeOf(window.location.hash));
  useEffect(() => {
    const changed = () => {
      setRoute(routeOf(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  return route;
};
