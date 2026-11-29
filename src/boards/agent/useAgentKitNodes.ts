import { useCallback, useEffect, useRef } from "react";
import {
  type AgentKitNode,
  isNodeRole,
  nodeRoleOf,
} from "../../../config/componentNodes";
import { useKitCanvasComponents } from "../../components/admin/ReviewCanvasComponents";
import type { BrandKit } from "../../services/brandKitService";
import { nodeStarter } from "../components/nodeStarters";
import { rememberComponents } from "../components/store";
import { componentsApi } from "../creative/components/componentsApi";

/**
 * The active brand's whiteboard nodes, for the canvas agent's tools
 * (kitNodeTools.ts): read through a ref, so a tool sees the latest list, and
 * a starter node made when the brand has none of a kind.
 */
export const useAgentKitNodes = (kit: BrandKit | null) => {
  const { data, mutate } = useKitCanvasComponents(kit?.id ?? null);
  const kitNodes = useRef<AgentKitNode[]>([]);
  useEffect(() => {
    kitNodes.current = (data ?? []).filter((c) => nodeRoleOf(c) !== null);
  }, [data]);

  const makeKitNode = useCallback(
    async (role: string): Promise<AgentKitNode | null> => {
      if (!(kit && isNodeRole(role))) {
        return null;
      }
      const saved = await componentsApi.save({
        ...nodeStarter(role, kit.resolvedDoc),
        kitId: kit.id,
      });
      rememberComponents([saved]);
      kitNodes.current = [...kitNodes.current, saved];
      await mutate((list = []) => [...list, saved], { revalidate: false });
      return saved;
    },
    [kit, mutate]
  );

  return { kitNodes, makeKitNode };
};
