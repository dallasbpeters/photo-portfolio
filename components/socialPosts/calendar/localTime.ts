/**
 * Times as a datetime-local field shows them ("2026-12-10T09:00", in the
 * viewer's own zone), to and from the ISO times posts keep.
 */

export const toLocalInput = (date: Date): string =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);

/** The field's value as ISO; null when empty or not a time. */
export const fromLocalInput = (value: string): string | null => {
  if (!value) {
    return null;
  }
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
};

/** "Thu 10 Dec, 09:00": short, for a row or a calendar. */
export const shortWhen = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
    weekday: "short",
  });
