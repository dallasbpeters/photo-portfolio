import {
  FRAMER_IMPORTS,
  FRAMER_MOUNT,
} from "../components/review/framerRuntime";

export const PAGE_MODULE_MARKUP =
  'class="framer-page-mount" data-framer-module=';

export const pageModuleHead = `<script type="importmap">${JSON.stringify({ imports: FRAMER_IMPORTS })}</script>
<style>#main,[data-framer-root]{min-height:100vh;background:inherit}.page-design__component:has(>.framer-page-mount){pointer-events:none}.framer-page-mount{width:100%;pointer-events:auto}.framer-page-mount *,.framer-page-mount *::before,.framer-page-mount *::after{box-sizing:border-box}</style>`;

/** Only the active breakpoint can own a document-level overlay or keyboard focus. */
export const pageModuleScript = `<script type="module">
${FRAMER_MOUNT}
for (const root of document.querySelectorAll(".framer-page-mount")) {
  // A Stage header sits beside the layouts, not in one: it is always shown.
  const layout = root.closest(".site-layout") ?? document.documentElement;
  let mounted = false, generation = 0, dispose;
  const sync = async () => {
    const visible = layout.getClientRects().length > 0;
    if (visible === mounted) return;
    mounted = visible;
    const current = ++generation;
    if (dispose) { dispose(); dispose = undefined; }
    if (visible) {
      const cleanup = await mountFramer(root, JSON.parse(root.dataset.framerModule), false, () => generation === current);
      if (current === generation) dispose = cleanup; else cleanup?.();
    }
  };
  new ResizeObserver(sync).observe(layout);
  sync();
}
</script>`;
