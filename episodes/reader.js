const art = document.querySelector("main");
const bar = document.querySelector(".reading-progress span");
const resume = document.querySelector(".resume");
const toolbar = document.querySelector(".reader-toolbar");
const menu = document.querySelector(".episode-menu");
let toolbarPosition = Math.max(0, scrollY);
const episode = art.dataset.episode;
const positionKey = "boundary-reader-episode-" + episode;
let saved = 0;
try { saved = Number(localStorage.getItem(positionKey)) || 0; } catch {}
resume.hidden = !(saved >= .05 && saved < .98);

function readingDistance() {
  return Math.max(1, art.offsetHeight - innerHeight);
}

function progress() {
  return Math.max(0, Math.min(1, (scrollY - art.offsetTop) / readingDistance()));
}

let drawPending = false;
let saveTimer;
function updateProgress() {
  if (drawPending) return;
  drawPending = true;
  requestAnimationFrame(() => {
    const position = Math.max(0, scrollY);
    const movement = position - toolbarPosition;
    if (position < art.offsetTop || movement < -12 || menu.open) {
      toolbar.classList.remove("is-hidden");
      toolbarPosition = position;
    } else if (movement > 12) {
      toolbar.classList.add("is-hidden");
      toolbarPosition = position;
    }
    bar.style.transform = `scaleX(${progress()})`;
    drawPending = false;
  });
}

function savePosition() {
  const position = progress();
  if (position < .01 && !resume.hidden) return;
  try {
    localStorage.setItem(positionKey, position.toFixed(4));
    if (position >= .01) localStorage.setItem("boundary-reader-last-episode", episode);
  } catch {}
}

document.addEventListener("click", event => {
  if (!menu.contains(event.target)) menu.open = false;
});
menu.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

function resumeReading() {
  resume.hidden = true;
  scrollTo({ top: art.offsetTop + saved * readingDistance(), behavior: "instant" });
}

resume.addEventListener("click", resumeReading);
if (location.hash === "#resume") {
  history.replaceState(history.state, "", location.pathname + location.search);
  if (!resume.hidden) resumeReading();
}
addEventListener("scroll", () => {
  updateProgress();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(savePosition, 160);
}, { passive: true });
addEventListener("resize", updateProgress);
addEventListener("pagehide", savePosition);
updateProgress();
