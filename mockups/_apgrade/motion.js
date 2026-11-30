(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const logo = document.querySelector(".logo-build");
  const replay = document.querySelector(".replay");
  const revealed = document.querySelectorAll(".reveal");
  let scroll;

  function assemble() {
    if (!logo || reduced.matches) return;
    logo.classList.remove("is-assembling");
    void logo.offsetWidth;
    logo.classList.add("is-assembling");
    logo.dataset.assemblyStart = String(performance.now());
    document.dispatchEvent(new Event("apgrade:assemble"));
  }

  function finishIntro() {
    root.classList.add("intro-leaving");
    root.classList.remove("intro-active");
    setTimeout(() => root.classList.remove("intro-leaving"), 1250);
  }

  if (root.classList.contains("intro-active")) {
    const intro = document.querySelector(".intro");
    const release = () => {
      // Keep the overlay mounted through the exit while the content starts moving.
      root.classList.add("intro-leaving");
      assemble();
      intro.addEventListener("animationend", (event) => {
        if (event.target === intro) finishIntro();
      }, { once: true });
    };
    const imageAssets = document.querySelectorAll(".part, .sculpture-fallback, .logo-poster");
    const ready = Promise.allSettled([
      document.fonts.ready,
      ...Array.from(imageAssets, (image) => image.decode()),
    ]);
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    Promise.all([delay(330), Promise.race([ready, delay(950)])]).then(release);
  } else {
    assemble();
  }

  if (replay) {
    replay.hidden = false;
    replay.addEventListener("click", assemble);
  }

  if ("IntersectionObserver" in window && !reduced.matches) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -30px", threshold: .04 });
    root.classList.add("motion-enabled");
    revealed.forEach((element) => observer.observe(element));
  }

  function configureScroll() {
    scroll?.destroy();
    scroll = null;
    if (window.Lenis && !reduced.matches) {
      scroll = new window.Lenis({ duration: 1, smoothWheel: true, autoRaf: true });
    }
  }
  configureScroll();
  reduced.addEventListener("change", configureScroll);

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!scroll || !link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const hash = link.getAttribute("href");
    const target = document.getElementById(hash.slice(1));
    if (!target) return;

    event.preventDefault();
    if (location.hash !== hash) history.pushState(null, "", hash);
    scroll.scrollTo(target, {
      offset: target.id === "top" ? 0 : -22,
      onComplete: () => {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      },
    });
  });
})();
