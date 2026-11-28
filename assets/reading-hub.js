const continueLink = document.querySelector("#continue-reading");
const episodes = Array.from(document.querySelectorAll(".episode-card")).reverse();

function updateContinueReading() {
  try {
    const progress = episodes.map(card => {
      const number = card.dataset.episode;
      const position = Number(localStorage.getItem("boundary-reader-episode-" + number));
      return { card, number, position };
    });
    const last = localStorage.getItem("boundary-reader-last-episode");
    let index = progress.findIndex(episode => episode.number === last && episode.position >= .01);
    if (index === -1) {
      // Earlier readers saved positions without recording which episode was opened last.
      index = progress.findLastIndex(episode => episode.position >= .05 && episode.position < .98);
      if (index === -1) index = progress.findLastIndex(episode => episode.position >= .98);
    }
    if (index === -1) {
      continueLink.hidden = true;
      return;
    }

    const finished = progress[index].position >= .98;
    const next = finished && progress[index + 1];
    const destination = next || progress[index];
    const resume = destination.position >= .05 && destination.position < .98;
    continueLink.href = destination.card.href + (resume ? "#resume" : "");
    continueLink.textContent = finished && !next
      ? "Reread Episode " + destination.number
      : "Continue reading · Episode " + destination.number;
    continueLink.hidden = false;
  } catch {
    continueLink.hidden = true;
  }
}

addEventListener("pageshow", updateContinueReading);
