export const REMOTION_SESSION_COOKIE = "viaskai_remotion_session";

export const remotionSessionToken = (header: string | null): string | null => {
  const entry = header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REMOTION_SESSION_COOKIE}=`));
  return entry
    ? decodeURIComponent(entry.slice(REMOTION_SESSION_COOKIE.length + 1))
    : null;
};

export const remotionAuthOrigin = (): string =>
  (process.env.REMOTION_AUTH_ORIGIN ?? "https://dallaspeters.com").replace(
    /\/$/,
    ""
  );
