import { isRecord } from "./model";

/**
 * Reading a webhook body, with nothing else: the stories in it (one story,
 * a list, or a list under stories, items or data) and the ids to delete.
 */

export const MAX_ITEMS = 500;

export const itemsOf = (body: unknown): unknown[] => {
  if (Array.isArray(body)) {
    return body;
  }
  if (!isRecord(body)) {
    return [];
  }
  const wrapped = body.stories ?? body.items ?? body.data;
  if (Array.isArray(wrapped)) {
    return wrapped;
  }
  // One story on its own.
  return "delete" in body ? [] : [body];
};

export const idsToDelete = (body: unknown): string[] =>
  isRecord(body) && Array.isArray(body.delete)
    ? body.delete.filter(
        (id): id is string => typeof id === "string" && id.length > 0
      )
    : [];
