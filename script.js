const header = document.querySelector(".header");
const burger = document.getElementById("burger");
const nav = document.getElementById("nav");

window.addEventListener("scroll", () => {
  header.classList.toggle("is-scrolled", window.scrollY > 10);
});

burger.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  burger.classList.toggle("is-open", open);
  burger.setAttribute("aria-expanded", open);
});

nav.querySelectorAll("a").forEach((link) =>
  link.addEventListener("click", () => {
    nav.classList.remove("is-open");
    burger.classList.remove("is-open");
    burger.setAttribute("aria-expanded", false);
  })
);

// Scale the phone mockup so the hero fits the column width and the screen height
const visualWrap = document.getElementById("visualWrap");
const VISUAL_W = 660;
const VISUAL_H = 560;

function fitVisual() {
  const column = visualWrap.parentElement;
  const cs = getComputedStyle(column);
  const innerW = column.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const isStacked = window.innerWidth <= 960;
  const colWidth = isStacked
    ? innerW
    : ((innerW - 20) * 1.15) / 2; // right grid column (1.15fr of 2fr, minus gap)
  const availH = isStacked ? Infinity : window.innerHeight - 64;
  // Desktop: grow to fill the screen like the design; stacked: never upscale
  const maxScale = isStacked ? 1 : 1.6;
  const fill = isStacked ? 1 : 0.8; // desktop: leave breathing room around the mockup
  const s = Math.min(maxScale, (colWidth / VISUAL_W) * fill, (availH / VISUAL_H) * fill);
  visualWrap.style.setProperty("--s", Math.max(s, 0.3).toFixed(3));
}

window.addEventListener("resize", fitVisual);
fitVisual();
