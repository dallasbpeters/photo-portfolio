/**
 * Registers the service worker in production only.
 *
 * Chrome will not offer installation without one that handles fetch. Skipped in
 * development, where a cached page would mask edits behind stale HTML.
 */
export const registerServiceWorker = (): void => {
  if (process.env.NODE_ENV !== "production") {
    return;
  }
  if (!("serviceWorker" in navigator)) {
    return;
  }
  const register = () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // A failed registration only costs offline support and installability;
      // the site itself is unaffected, so there is nothing to surface.
    });
  };
  // After load, to keep it off the critical path for the first paint.
  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }
};
