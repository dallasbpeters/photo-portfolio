/** A plain object, or null for anything else. */
const bag = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

/**
 * A config whose auto layout (config/stackLayout.ts) lists its items under
 * other ids: board ids to layer ids when a component is saved, and back when
 * it is opened to edit. Items with no new id are dropped from the list.
 */
export const stackChildrenAs = (
  config: Record<string, unknown>,
  idOf: (id: string) => string | undefined
): Record<string, unknown> => {
  const stack = bag(config.stack);
  if (!(stack && Array.isArray(stack.children))) {
    return config;
  }
  const children = stack.children
    .map((id) => (typeof id === "string" ? idOf(id) : undefined))
    .filter((id): id is string => id !== undefined);
  // Each item's sizing is kept by the same id, so it moves with it.
  const sized = bag(stack.items);
  const items = sized
    ? Object.fromEntries(
        Object.entries(sized).flatMap(([id, v]) => {
          const next = idOf(id);
          return next ? [[next, v]] : [];
        })
      )
    : undefined;
  return {
    ...config,
    stack: { ...stack, children, ...(items ? { items } : {}) },
  };
};
