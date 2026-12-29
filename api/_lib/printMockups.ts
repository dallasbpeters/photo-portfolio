import { mockupPlanOf } from "../../config/printMockupPlan.js";
import { mayOpenKit } from "./clientBrands.js";
import { getSql } from "./db.js";
import { text, UUID } from "./printCommon.js";
import { keepMockup, mockupKept } from "./printMockupRender.js";
import { kitPrintProducts } from "./printOrders.js";

/**
 * A brand's print mockups, made where missing (printMockupRender.ts).
 *
 * Asked by the page when a mockup it was promised is not there yet, for
 * those products, and by whoever saves a print file, for all of them, so
 * the next visit finds every mockup ready.
 */

interface Asker {
  email: string;
  role: string;
  userId: string;
}

/** At most this many drawn per request: the rest come on the next ask. */
const MAX_DRAWN = 24;

export const printMockups = async (
  user: Asker,
  body: Record<string, unknown>
): Promise<{ body: unknown; status: number }> => {
  const kitId = text(body.kitId, 36);
  if (!(UUID.test(kitId) && (await mayOpenKit(user, kitId)))) {
    return { body: { error: "That brand isn't shared with you" }, status: 403 };
  }
  const wanted = Array.isArray(body.productIds)
    ? new Set(body.productIds.filter((id) => typeof id === "string"))
    : null;
  const { files, products } = await kitPrintProducts(getSql(), kitId);
  const plans = products.flatMap((product) => {
    if (wanted && !wanted.has(product.id)) {
      return [];
    }
    const plan = mockupPlanOf(kitId, product, files);
    return plan ? [{ id: product.id, plan }] : [];
  });
  // Products that share a design share a mockup: draw each once.
  const unique = [...new Map(plans.map((p) => [p.plan.path, p])).values()];
  const mockups: Record<string, string> = {};
  const ready = new Set<string>();
  let drawn = 0;
  for (const { plan } of unique) {
    // biome-ignore lint/performance/noAwaitInLoops: one at a time keeps the function's memory flat; each holds a full-size template.
    if (await mockupKept(plan)) {
      ready.add(plan.path);
      continue;
    }
    if (drawn >= MAX_DRAWN) {
      break;
    }
    try {
      await keepMockup(plan);
      ready.add(plan.path);
      drawn += 1;
    } catch (e) {
      console.error("[print mockup]", plan.path, e);
    }
  }
  // Only the ones there now: a mockup that could not be drawn is left out,
  // and the page draws its own.
  for (const { id, plan } of plans) {
    if (ready.has(plan.path)) {
      mockups[id] = plan.url;
    }
  }
  return { body: { drawn, mockups }, status: 200 };
};
