/**
 * Scroll effects (config/conceptEffects.ts): parallax speed, a pose that
 * moves with the layer's trip through the window, and sticking at a top
 * offset for a distance.
 *
 * One function, with no outside references, drives every layer that has a
 * `data-fx-scroll` setting under a root. The builder's Preview calls it, and
 * a published page runs its source as written (siteDocument.ts), so both
 * move the same way. It sets CSS's own translate, scale and rotate
 * properties, which add to the layer's transform rather than replace it, and
 * a fade variable that multiplies its opacity.
 */
export function runScrollEffects(root: ParentNode, win: Window): () => void {
  const layers = [
    ...root.querySelectorAll<HTMLElement>("[data-fx-scroll]"),
  ].map((node) => {
    let setting: {
      from?: Record<string, number>;
      speed?: number;
      sticky?: { distance: number; top: number };
      to?: Record<string, number>;
    } = {};
    try {
      setting = JSON.parse(node.dataset.fxScroll ?? "{}");
    } catch {
      setting = {};
    }
    return { node, setting };
  });
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  // Reduced motion keeps sticking, which is layout, and drops the rest.
  const calm = win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const update = () => {
    const height = win.innerHeight;
    // Measure every layer as drawn without this effect, then move them all:
    // measuring a moved layer would feed its last move into the next one.
    for (const { node } of layers) {
      node.style.translate = "";
      node.style.rotate = "";
      node.style.scale = "";
    }
    const placed = layers.map(({ node }) => {
      const rect = node.getBoundingClientRect();
      return {
        rect,
        scale: node.offsetWidth ? rect.width / node.offsetWidth || 1 : 1,
      };
    });
    layers.forEach(({ node, setting }, index) => {
      // The page may be drawn scaled to fit; offsets are in page pixels.
      const { rect, scale } = placed[index];
      const { top } = rect;
      let shift = 0;
      if (!calm && setting.speed !== undefined && setting.speed !== 100) {
        const centre = top + rect.height / 2 - height / 2;
        shift += (centre * (setting.speed - 100)) / 100 / scale;
      }
      if (setting.sticky) {
        const pinned = setting.sticky.top * scale - top;
        shift += Math.max(0, Math.min(setting.sticky.distance, pinned / scale));
      }
      let pose = { opacity: 100, rotate: 0, scale: 1, x: 0, y: 0 };
      if (!calm && (setting.from || setting.to)) {
        // 0 as its top meets the window's bottom, 1 as its bottom leaves the top.
        const t = Math.max(
          0,
          Math.min(1, (height - top) / (height + rect.height))
        );
        const from = { ...pose, ...setting.from };
        const to = { ...pose, ...setting.to };
        pose = {
          opacity: mix(from.opacity, to.opacity, t),
          rotate: mix(from.rotate, to.rotate, t),
          scale: mix(from.scale, to.scale, t),
          x: mix(from.x, to.x, t),
          y: mix(from.y, to.y, t),
        };
      }
      node.style.translate = `${pose.x}px ${pose.y + shift}px`;
      node.style.rotate = `${pose.rotate}deg`;
      node.style.scale = String(pose.scale);
      node.style.setProperty("--fx-scroll-o", String(pose.opacity / 100));
    });
  };
  let frame = 0;
  const onScroll = () => {
    if (!frame) {
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    }
  };
  win.addEventListener("scroll", onScroll, { capture: true, passive: true });
  win.addEventListener("resize", onScroll);
  update();
  return () => {
    win.removeEventListener("scroll", onScroll, { capture: true });
    win.removeEventListener("resize", onScroll);
    win.cancelAnimationFrame(frame);
  };
}
