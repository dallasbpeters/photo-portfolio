import "server-only";
import type { webhook } from "@/db/schema";
import { requireUser } from "./auth";
import { teamOf } from "./team";

/**
 * Who an integration belongs to. "me": a person's own, told about their
 * own posts. "team": a team's, set by its owner, told about every member.
 * Nothing is site-wide: each team is its own customer.
 */

export type IntegrationScope = "me" | "team";

/** Who may act for a scope, and the owner columns a new one gets. */
export const ownerFor = async (scope: IntegrationScope) => {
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
): IntegrationScope => (hook.userId ? "me" : "team");

/** The page every integration is on. */
export const INTEGRATIONS_PAGE = "/integrations";

export const isScope = (value: unknown): value is IntegrationScope =>
  value === "me" || value === "team";
