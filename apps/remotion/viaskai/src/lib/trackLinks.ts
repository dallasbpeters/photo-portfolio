import { createHmac, timingSafeEqual } from "node:crypto";
import { OWN_TRACKS_FOLDER } from "../../types/tracks";

/** Where finished videos are kept. */
export const RENDERS_FOLDER = "renders/";

/** The route that hands out an added track or a finished video. */
export const TRACK_FILE_API = "/api/remotion/tracks/file";

const DAY = 24 * 60 * 60 * 1000;

const bytes = (text: string) => new TextEncoder().encode(text);

const sign = (pathname: string, expires: string, secret: string): string =>
  createHmac("sha256", secret).update(`${expires}:${pathname}`).digest("hex");

/**
 * The app's file storage is private, and the machine that renders a video has
 * no sign-in, so each track gets a link that works by itself for a day. So
 * does each finished video, to download it.
 */
export const trackLink = (
  origin: string,
  pathname: string,
  secret: string,
  now = Date.now()
): string => {
  const expires = String(now + DAY);
  const url = new URL(TRACK_FILE_API, origin);
  url.searchParams.set("pathname", pathname);
  url.searchParams.set("expires", expires);
  url.searchParams.set("signature", sign(pathname, expires, secret));
  return url.toString();
};

/** The file a link is for, or null when the link is altered or too old. */
export const trackFromLink = (
  link: string,
  secret: string,
  now = Date.now()
): string | null => {
  const { searchParams } = new URL(link);
  const pathname = searchParams.get("pathname") ?? "";
  const expires = searchParams.get("expires") ?? "";
  const given = bytes(searchParams.get("signature") ?? "");
  const wanted = bytes(sign(pathname, expires, secret));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return null;
  }
  const shared = [OWN_TRACKS_FOLDER, RENDERS_FOLDER].some((folder) =>
    pathname.startsWith(folder)
  );
  return shared && Number(expires) >= now ? pathname : null;
};
