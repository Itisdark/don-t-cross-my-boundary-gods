(() => {
  const art = document.querySelector("main[data-episode]");
  if (!art) return;

  const images = [...art.querySelectorAll("img")];
  const bar = document.querySelector(".reading-progress span");
  const resume = document.querySelector(".resume");
  const toolbar = document.querySelector(".reader-toolbar");
  const menu = document.querySelector(".episode-menu");
  const tools = document.querySelector(".reader-options");
  const dialog = document.querySelector(".reader-dialog");
  const picker = dialog.querySelector(".reader-page-select");
  const feedback = dialog.querySelector(".reader-message");
  const focus = dialog.querySelector(".reader-focus");
  const episode = Number(art.dataset.episode);
  const positionKey = "boundary-reader-episode-" + episode;
  let toolbarPosition = Math.max(0, scrollY);
  let drawPending = false;
  let saveTimer;
  let hasScrolled = false;
  let startupFrame;

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch { return false; }
  }

  const saved = Math.max(0, Math.min(1, Number(read(positionKey)) || 0));
  resume.hidden = !(saved >= .05 && saved < .98);

  function artTop() {
    return art.getBoundingClientRect().top + scrollY;
  }

  function readingDistance() {
    return Math.max(1, art.offsetHeight - innerHeight);
  }

  function progress() {
    return Math.max(0, Math.min(1, (scrollY - artTop()) / readingDistance()));
  }

  function currentPage() {
    const remaining = images.findIndex(image => image.getBoundingClientRect().bottom > Math.min(innerHeight * .33, 160));
    return remaining === -1 ? images.length : remaining + 1;
  }

  function revealToolbar() {
    toolbar.classList.remove("is-hidden");
    toolbarPosition = Math.max(0, scrollY);
  }

  function renderProgress() {
    if (drawPending) return;
    drawPending = true;
    requestAnimationFrame(() => {
      const y = Math.max(0, scrollY);
      const delta = y - toolbarPosition;
      if (y < artTop() || delta < -12 || menu.open || dialog.open) revealToolbar();
      else if (delta > 18 && document.body.classList.contains("reader-immersive")) {
        toolbar.classList.add("is-hidden");
        toolbarPosition = y;
      }
      bar.style.transform = "scaleX(" + progress() + ")";
      drawPending = false;
    });
  }

  function savePosition() {
    if (!hasScrolled) return;
    const position = progress();
    if (position < .01 && !resume.hidden) return;
    write(positionKey, position.toFixed(4));
    if (position >= .01) write("boundary-reader-last-episode", String(episode));
  }

  function jumpToPage(page) {
    const image = images[page - 1];
    if (!image) return false;
    image.loading = "eager";
    image.scrollIntoView({ block: "start", behavior: "instant" });
    revealToolbar();
    history.replaceState(history.state, "", "#page-" + page);
    return true;
  }

  function resumeReading() {
    resume.hidden = true;
    scrollTo({ top: artTop() + saved * readingDistance(), behavior: "instant" });
    revealToolbar();
  }

  resume.addEventListener("click", resumeReading);
  if (location.hash === "#resume") {
    history.replaceState(history.state, "", location.pathname + location.search);
    if (!resume.hidden) startupFrame = requestAnimationFrame(resumeReading);
  } else {
    const bookmark = /^#page-(\d+)$/.exec(location.hash);
    if (bookmark) startupFrame = requestAnimationFrame(() => jumpToPage(Number(bookmark[1])));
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

  addEventListener("scroll", () => {
    hasScrolled = true;
    renderProgress();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(savePosition, 160);
  }, { passive: true });
  addEventListener("resize", renderProgress);
  addEventListener("pagehide", () => {
    if (startupFrame) cancelAnimationFrame(startupFrame);
    savePosition();
  });

  if (typeof dialog.showModal === "function") {
    images.forEach((_, index) => picker.add(new Option("Page " + (index + 1) + " of " + images.length, index + 1)));
    tools.hidden = false;
    tools.addEventListener("click", () => {
      feedback.textContent = "";
      picker.value = String(currentPage());
      dialog.showModal();
    });
    dialog.addEventListener("close", () => {
      revealToolbar();
      tools.focus({ preventScroll: true });
    });
    picker.addEventListener("change", () => {
      const page = Number(picker.value);
      dialog.close();
      jumpToPage(page);
    });
    dialog.querySelector(".reader-bookmark").addEventListener("click", () => {
      const page = currentPage();
      const result = write("boundary-reader-bookmark", JSON.stringify({ episode, page }));
      feedback.textContent = result ? "Page " + page + " bookmarked. Find it on the homepage." : "Bookmarks are unavailable in this browser.";
    });
    dialog.querySelector(".reader-share").addEventListener("click", async () => {
      const url = new URL(location.href);
      url.hash = "page-" + currentPage();
      try {
        if (navigator.share) await navigator.share({ title: document.title, url: url.href });
        else {
          await navigator.clipboard.writeText(url.href);
          feedback.textContent = "Page link copied.";
        }
      } catch (error) {
        if (error.name !== "AbortError") feedback.textContent = url.href;
      }
    });
    focus.addEventListener("click", () => {
      const page = currentPage();
      const enabled = document.body.classList.toggle("reader-immersive");
      focus.setAttribute("aria-pressed", String(enabled));
      dialog.close();
      jumpToPage(page);
    });
  }

  art.addEventListener("click", () => {
    if (toolbar.classList.contains("is-hidden")) revealToolbar();
  });
  renderProgress();
})();
