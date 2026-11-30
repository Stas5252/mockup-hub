if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !location.hash) {
  const root = document.documentElement;
  root.classList.add("intro-active");
  // Content remains reachable if a later script or request fails.
  setTimeout(() => root.classList.remove("intro-active", "intro-leaving"), 2400);
}
