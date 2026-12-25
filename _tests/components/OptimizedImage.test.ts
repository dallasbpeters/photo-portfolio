import { describe, expect, it } from "vitest";
import { OPTIMIZER_HOSTS } from "../../components/OptimizedImage";
import { OPTIMIZER_REMOTE_HOSTS } from "../../config/imageOptimizer";

/**
 * The client's list of optimizable hosts and the optimizer's must match exactly.
 *
 * A host missing from the optimizer's list is rewritten to /_vercel/image and refused
 * with a 400 — a broken picture on the live site only. A host missing from the
 * client list is merely served unoptimized. Either drift is a bug, and only one
 * of them is visible in development.
 */
describe("OPTIMIZER_HOSTS", () => {
  it("matches the optimizer's remote hosts", () => {
    expect([...OPTIMIZER_HOSTS].sort()).toEqual(
      [...OPTIMIZER_REMOTE_HOSTS].sort()
    );
  });

  it("includes Pinterest's image host", () => {
    expect(OPTIMIZER_HOSTS).toContain("i.pinimg.com");
  });
});
