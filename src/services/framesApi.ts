import type { InventoryFrame } from "../../config/frameInventory";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/** Every frame on every board, for the admin's frame list. */
export const listAllFrames = async (): Promise<InventoryFrame[]> => {
  const res = await fetch(`${apiBase()}/api/boards?frames=1`, {
    headers: jsonHeaders(),
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, "Could not load frames"));
  }
  return (await res.json()) as InventoryFrame[];
};
