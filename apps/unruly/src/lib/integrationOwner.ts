import "server-only";
import type { webhook } from "@/db/schema";
import { requireAdmin, requireUser } from "./auth";
import { teamOf } from "./team";

/**
 * Who an integration belongs to. "me": a person's own, told about their
 * own posts. "team": a team's, set by its owner, told about every member.
 * "site": the whole site's, set by any admin, told about everything.
 */

export type IntegrationScope = "me" | "site" | "team";

/** Who may act for a scope, and the owner columns a new one gets. */
export const ownerFor = async (scope: IntegrationScope) => {
  if (scope === "site") {
    const me = await requireAdmin();
    return { me, teamId: null, userId: null };
  }
  const me = await requireUser();
  if (scope === "me") {
    return { me, teamId: null, userId: me.id };
  }
  const mine = await teamOf(me.id);
  if (!mine?.owner) {
    throw new Error("Only the team's owner can change its integrations.");
  }
  return { me, teamId: mine.team.id, userId: null };
};

export const scopeOf = (
  hook: Pick<typeof webhook.$inferSelect, "teamId" | "userId">
): IntegrationScope => {
  if (hook.userId) {
    return "me";
  }
  return hook.teamId ? "team" : "site";
};

/** The page each scope's integrations are on. */
export const pageOf = (scope: IntegrationScope) =>
  scope === "site" ? "/admin/integrations" : "/integrations";

export const isScope = (value: unknown): value is IntegrationScope =>
  value === "me" || value === "team" || value === "site";
