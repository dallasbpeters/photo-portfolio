(() => {
  try {
    const saved = localStorage.getItem("theme");
    const choice = saved === "dark" || saved === "light" ? saved : "system";
    const dark =
      choice === "dark" ||
      (choice === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  } catch {
    // Storage access is optional; CSS keeps the page usable without it.
  }
})();
