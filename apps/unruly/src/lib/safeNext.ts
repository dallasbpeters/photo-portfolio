/**
 * Where to go after signing in: a page on this site, or the Wire. Never
 * another site ("//evil.example" or "https://…"), so a link can't use the
 * sign-in page to send someone away.
 */
export const safeNext = (next: string | undefined | null): string =>
  next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : "/wire";
