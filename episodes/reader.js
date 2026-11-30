(() => {
  const art = document.querySelector("main[data-episode]");
  const sections = [...art.children];
  const episode = Number(art.dataset.episode);
  const count = sections.length;
  const positionKey = "boundary-reader-episode-" + episode;
  const locationKey = "boundary-reader-location-" + episode;
  const modeKey = "boundary-reader-mode";
  const toolbar = document.querySelector(".reader-toolbar");
  const menu = document.querySelector(".episode-menu");
  const controls = toolbar.querySelector(".page-controls");
  const pages = toolbar.querySelector(".reader-pages");
  const previous = toolbar.querySelector(".reader-prev");
  const next = toolbar.querySelector(".reader-next");
  const tools = toolbar.querySelector(".reader-options");
  const bar = toolbar.querySelector(".reading-progress span");
  const dialog = document.querySelector(".reader-dialog");
  const pageForm = dialog.querySelector(".reader-page-control");
  const picker = dialog.querySelector(".reader-page-select");
  const feedback = dialog.querySelector(".reader-message");
  const focus = dialog.querySelector(".reader-focus");
  const resume = document.querySelector(".resume");
  const footer = document.querySelector(".episode-footer");
  const announcement = document.querySelector(".reader-announcement");

  let mode = "scroll";
  let page = 1;
  let best = clamp(Number(read(positionKey)) || 0);
  let savedLocation;
  let toolbarPosition = Math.max(0, scrollY);
  let tracking = false;
  let drawPending = false;
  let saveTimer;
  let touchStart;
  let dialogOpener;
  let menuAnimation;

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch { return false; }
  }

  function clamp(value) {
    return Math.max(0, Math.min(1, value));
  }

  function validPage(number) {
    return Number.isInteger(number) && number >= 1 && number <= count;
  }

  try {
    const stored = JSON.parse(read(locationKey));
    if (stored && validPage(stored.page) && Number.isFinite(stored.offset)) savedLocation = stored;
  } catch {}

  resume.hidden = !(best >= .01 && best < .98);

  function readingLine() {
    return toolbar.offsetHeight + Math.min(innerHeight * .27, 155);
  }

  function readingLocation() {
    const line = readingLine();
    if (mode === "scroll") {
      const index = sections.findIndex(section => section.getBoundingClientRect().bottom > line);
      page = index === -1 ? count : index + 1;
    }
    const bounds = sections[page - 1].getBoundingClientRect();
    const offset = clamp((line - bounds.top) / Math.max(1, bounds.height));
    return { page, offset };
  }

  function revealToolbar() {
    toolbar.classList.remove("is-hidden");
    toolbarPosition = Math.max(0, scrollY);
  }

  function renderProgress() {
    const location = readingLocation();
    const y = Math.max(0, scrollY);
    const delta = y - toolbarPosition;
    if (art.getBoundingClientRect().top > readingLine() || delta < -12 || menu.open || dialog.open) {
      revealToolbar();
    } else if (delta > 24 && document.body.classList.contains("reader-immersive")) {
      toolbar.classList.add("is-hidden");
      toolbarPosition = y;
    }
    pages.textContent = location.page + " / " + count;
    pages.setAttribute("aria-label", "Jump to page, page " + location.page + " of " + count);
    previous.disabled = location.page === 1;
    next.disabled = location.page === count;
    const complete = location.page === count && art.getBoundingClientRect().bottom <= innerHeight + 2;
    bar.style.transform = "scaleX(" + (complete ? 1 : (location.page - 1 + location.offset) / count) + ")";
  }

  function savePosition() {
    if (!tracking || art.getBoundingClientRect().top > readingLine()) return;
    const location = readingLocation();
    const finished = location.page === count && art.getBoundingClientRect().bottom <= innerHeight + 2;
    const position = (location.page - 1 + location.offset) / count;
    best = Math.max(best, finished ? 1 : Math.max(.01, Math.min(.97, position)));
    write(positionKey, best.toFixed(4));
    write("boundary-reader-last-episode", String(episode));
    write(locationKey, JSON.stringify(location));
  }

  function displayPage(number) {
    page = number;
    sections.forEach((section, index) => {
      section.hidden = mode === "page" && index + 1 !== number;
    });
    document.body.classList.toggle("reader-paged", mode === "page");
    footer.hidden = mode === "page" && number !== count;
  }

  function moveTo(number, { offset, updateHash = false, announce = false } = {}) {
    if (!validPage(number)) return;
    displayPage(number);
    const section = sections[number - 1];
    const sectionImages = section.matches("img") ? [section] : section.querySelectorAll("img");
    for (const image of sectionImages) image.loading = "eager";
    const bounds = section.getBoundingClientRect();
    const buffer = offset === undefined ? toolbar.offsetHeight + 4 : readingLine();
    const distance = offset === undefined ? 0 : clamp(offset) * bounds.height;
    scrollTo({ top: Math.max(0, bounds.top + scrollY + distance - buffer), behavior: "instant" });
    revealToolbar();
    if (updateHash) history.replaceState(history.state, "", "#page-" + number);
    if (announce) announcement.textContent = "Page " + number + " of " + count;
    renderProgress();
  }

  function selectPage(number) {
    if (!validPage(number)) return;
    tracking = true;
    moveTo(number, { updateHash: true, announce: true });
    savePosition();
  }

  function resumeReading() {
    resume.hidden = true;
    tracking = true;
    if (savedLocation) {
      moveTo(savedLocation.page, { offset: savedLocation.offset });
    } else {
      displayPage(1);
      const distance = Math.max(1, art.offsetHeight - innerHeight);
      scrollTo({ top: art.getBoundingClientRect().top + scrollY + best * distance, behavior: "instant" });
      const legacy = readingLocation();
      if (dialog.querySelector('input[value="page"]').checked) {
        mode = "page";
        moveTo(legacy.page, { offset: legacy.offset });
      }
      revealToolbar();
      renderProgress();
    }
    savePosition();
  }

  function setMode(value) {
    if (mode === value) return;
    const location = readingLocation();
    const beforeArt = art.getBoundingClientRect().top > readingLine();
    mode = value;
    write(modeKey, mode);
    if (beforeArt) {
      displayPage(1);
      renderProgress();
    } else {
      moveTo(location.page, { offset: location.offset });
    }
  }

  resume.addEventListener("click", () => {
    if (!savedLocation) mode = "scroll";
    resumeReading();
  });
  previous.addEventListener("click", () => selectPage(readingLocation().page - 1));
  next.addEventListener("click", () => selectPage(readingLocation().page + 1));

  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener("toggle", () => {
    if (!menu.open) return;
    revealToolbar();
    cancelAnimationFrame(menuAnimation);
    menuAnimation = requestAnimationFrame(() => {
      const selected = menu.querySelector('[aria-current="page"]');
      const list = selected.parentElement;
      list.scrollTop = selected.offsetTop - list.clientHeight / 2 + selected.offsetHeight / 2;
    });
  });
  menu.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });

  addEventListener("scroll", () => {
    if (art.getBoundingClientRect().top <= readingLine()) tracking = true;
    if (!drawPending) {
      drawPending = true;
      requestAnimationFrame(() => {
        renderProgress();
        drawPending = false;
      });
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(savePosition, 150);
  }, { passive: true });
  addEventListener("resize", renderProgress);
  addEventListener("pagehide", savePosition);
  addEventListener("keydown", event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        dialog.open || menu.open || event.target.closest?.("input, select, textarea, [contenteditable]")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      selectPage(readingLocation().page + (event.key === "ArrowRight" ? 1 : -1));
    }
  });

  art.addEventListener("pointerdown", event => {
    touchStart = mode === "page" && event.pointerType === "touch" && event.isPrimary
      ? { id: event.pointerId, x: event.clientX, y: event.clientY }
      : null;
  });
  art.addEventListener("pointercancel", () => { touchStart = null; });
  art.addEventListener("pointerup", event => {
    if (!touchStart || touchStart.id !== event.pointerId) return;
    const x = event.clientX - touchStart.x;
    const y = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(x) >= 55 && Math.abs(x) > Math.abs(y) * 1.7) {
      selectPage(readingLocation().page + (x < 0 ? 1 : -1));
    }
  });
  art.addEventListener("click", () => {
    if (toolbar.classList.contains("is-hidden")) revealToolbar();
  });

  if (typeof dialog.showModal === "function") {
    sections.forEach((_, index) => picker.add(new Option("Page " + (index + 1) + " of " + count, index + 1)));
    controls.hidden = false;
    tools.hidden = false;
    for (const button of [tools, pages]) {
      button.addEventListener("click", () => {
        dialogOpener = button;
        feedback.textContent = "";
        picker.value = String(readingLocation().page);
        dialog.showModal();
        if (button === pages) picker.focus({ preventScroll: true });
      });
    }
    dialog.addEventListener("close", () => {
      revealToolbar();
      dialogOpener?.focus({ preventScroll: true });
    });
    pageForm.addEventListener("submit", event => {
      event.preventDefault();
      dialog.close();
      selectPage(Number(picker.value));
    });
    dialog.querySelector(".reader-mode-control").addEventListener("change", event => setMode(event.target.value));
    dialog.querySelector(".reader-bookmark").addEventListener("click", () => {
      const number = readingLocation().page;
      const result = write("boundary-reader-bookmark", JSON.stringify({ episode, page: number }));
      feedback.textContent = result ? "Page " + number + " bookmarked. Find it on the homepage." : "Bookmarks are unavailable in this browser.";
    });
    dialog.querySelector(".reader-share").addEventListener("click", async () => {
      const url = new URL(location.href);
      url.hash = "page-" + readingLocation().page;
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
      const location = readingLocation();
      const beforeArt = art.getBoundingClientRect().top > readingLine();
      const enabled = document.body.classList.toggle("reader-immersive");
      focus.setAttribute("aria-pressed", String(enabled));
      dialog.close();
      if (!beforeArt) moveTo(location.page, { offset: location.offset });
    });
  }

  const savedMode = read(modeKey) === "page" && !tools.hidden ? "page" : "scroll";
  dialog.querySelector('input[value="' + savedMode + '"]').checked = true;
  const fragment = () => /^#page-(\d+)$/.exec(location.hash);
  if (location.hash === "#resume") {
    history.replaceState(history.state, "", location.pathname + location.search);
    if (!resume.hidden) {
      mode = savedLocation ? savedMode : "scroll";
      requestAnimationFrame(resumeReading);
    } else {
      mode = savedMode;
      displayPage(1);
    }
  } else {
    mode = savedMode;
    const target = Number(fragment()?.[1]);
    displayPage(validPage(target) ? target : 1);
    if (validPage(target)) requestAnimationFrame(() => selectPage(target));
  }
  addEventListener("hashchange", () => {
    const target = Number(fragment()?.[1]);
    if (validPage(target)) selectPage(target);
  });
  renderProgress();
})();
