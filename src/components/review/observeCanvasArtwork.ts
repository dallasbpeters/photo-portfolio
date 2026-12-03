/** Shared by the React view and standalone HTML. Measure before page zoom,
 * including when a previously hidden variant or breakpoint becomes visible. */
export function observeCanvasArtwork(host: HTMLElement) {
  const frame = host.firstElementChild;
  if (!frame) {
    return;
  }
  const observer = new ResizeObserver(([entry]) => {
    if (!entry?.contentRect.width) {
      return;
    }
    const { width, height } = entry.contentRect;
    host.style.setProperty(
      "--artwork-scale-x",
      String(width / Number(host.dataset.artworkWidth))
    );
    host.style.setProperty(
      "--artwork-scale-y",
      String(height / Number(host.dataset.artworkHeight))
    );
  });
  observer.observe(frame);
  return () => observer.disconnect();
}
