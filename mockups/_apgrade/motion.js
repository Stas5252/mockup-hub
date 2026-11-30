const logo = document.querySelector(".logo-build");
const replay = document.querySelector(".replay");
const chrome = document.querySelector(".chrome-stage");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

if (logo && replay) {
  replay.hidden = false;
  replay.addEventListener("click", () => {
    logo.classList.remove("is-assembling");
    // Flush the prior animation so repeated clicks start from frame one.
    void logo.offsetWidth;
    logo.classList.add("is-assembling");
  });
}

if (chrome) {
  chrome.addEventListener("pointermove", (event) => {
    if (reducedMotion.matches || event.pointerType !== "mouse") return;

    const { left, top, width, height } = chrome.getBoundingClientRect();
    const x = (event.clientX - left) / width - 0.5;
    const y = (event.clientY - top) / height - 0.5;
    chrome.style.setProperty("--pitch", `${-y * 12}deg`);
    chrome.style.setProperty("--yaw", `${x * 15}deg`);
  });
  chrome.addEventListener("pointerleave", () => {
    chrome.style.removeProperty("--pitch");
    chrome.style.removeProperty("--yaw");
  });
}
