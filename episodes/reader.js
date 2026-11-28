const art = document.querySelector("main");
const bar = document.querySelector(".reading-progress span");
const resume = document.querySelector(".resume");
const positionKey = "boundary-reader-episode-" + art.dataset.episode;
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
    bar.style.transform = `scaleX(${progress()})`;
    drawPending = false;
  });
}

function savePosition() {
  const position = progress();
  if (position < .01 && !resume.hidden) return;
  try { localStorage.setItem(positionKey, position.toFixed(4)); } catch {}
}

resume.addEventListener("click", () => {
  resume.hidden = true;
  scrollTo(0, art.offsetTop + saved * readingDistance());
});
addEventListener("scroll", () => {
  updateProgress();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(savePosition, 160);
}, { passive: true });
addEventListener("resize", updateProgress);
addEventListener("pagehide", savePosition);
updateProgress();
