(() => {
  const menuToggle = document.querySelector(".menu-toggle");
  const menu = document.querySelector("#site-links");
  menuToggle.addEventListener("click", () => {
    const open = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!open));
  });
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) menuToggle.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
      menuToggle.setAttribute("aria-expanded", "false");
      if (menuToggle.getClientRects().length) menuToggle.focus();
    }
  });
  menuToggle.hidden = false;

  const library = document.querySelector(".episode-grid");
  const cards = Array.from(library.querySelectorAll(".episode-card")).map(link => ({
    link,
    row: link.closest("li"),
    number: Number(link.dataset.episode),
    words: link.textContent.toLowerCase().replace(/\s+/g, " ").trim()
  }));
  const ascending = [...cards].sort((a, b) => a.number - b.number);
  const descending = [...ascending].reverse();
  const resumeLink = document.querySelector("#continue-reading");
  const startLink = document.querySelector("#start-reading");
  const bookmarkLink = document.querySelector("#saved-page");
  const search = document.querySelector("#chapter-search");
  const sort = document.querySelector("#chapter-sort");
  const accessFilter = document.querySelector("#chapter-access-filter");
  let unlocked = false;
  const unread = document.querySelector("#unread");
  const empty = document.querySelector("#no-episodes");

  function load(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function position(number) {
    return Math.max(0, Math.min(1, Number(load("boundary-reader-episode-" + number)) || 0));
  }

  function syncReading() {
    const last = Number(load("boundary-reader-last-episode"));
    const valid = last > 0 && ascending.some(card => card.number === last) && position(last) >= .01;
    const older = descending.find(card => position(card.number) >= .01 && position(card.number) < .98)
      || descending.find(card => position(card.number) >= .98);
    const current = valid ? last : older?.number;
    resumeLink.hidden = !current;
    startLink.hidden = Boolean(current);
    if (current) {
      const finished = position(current) >= .98;
      const next = finished && ascending.find(card => card.number > current);
      const number = next ? next.number : current;
      const resume = position(number) >= .01 && position(number) < .98;
      resumeLink.href = "/episodes/" + number + "/" + (resume ? "#resume" : "");
      resumeLink.textContent = (number > 5 && !unlocked ? "Unlock Episode " : finished && !next ? "Reread Episode " : "Continue Episode ") + number;
    }

    let bookmark = null;
    try { bookmark = JSON.parse(load("boundary-reader-bookmark")); } catch {}
    const hasBookmark = bookmark && Number.isInteger(bookmark.page) && bookmark.page > 0
      && ascending.some(card => card.number === bookmark.episode);
    bookmarkLink.hidden = !hasBookmark;
    if (hasBookmark) {
      bookmarkLink.href = "/episodes/" + bookmark.episode + "/#page-" + bookmark.page;
      bookmarkLink.textContent = "Bookmark · Episode " + bookmark.episode + ", page " + bookmark.page;
    }
    cards.forEach(card => {
      let badge = card.link.querySelector(".read-state");
      const progress = position(card.number);
      if (!badge && progress >= .01) {
        badge = document.createElement("small");
        badge.className = "read-state";
        card.link.querySelector(".episode-card-copy").append(badge);
      }
      if (badge) {
        badge.hidden = progress < .01;
        badge.textContent = progress >= .98 ? "Finished" : Math.max(1, Math.floor(progress * 100)) + "% read";
      }
    });
    filterEpisodes();
  }

  function filterEpisodes() {
    const query = search.value.toLowerCase().trim();
    const episodeNumber = /^(?:episode\s+)?0*(\d+)$/.exec(query);
    const words = query.split(/\s+/).filter(Boolean);
    const onlyUnread = unread.getAttribute("aria-pressed") === "true";
    let shown = 0;
    cards.forEach(card => {
      const match = episodeNumber ? card.number === Number(episodeNumber[1]) : words.every(word => card.words.includes(word));
      const access = card.number <= 5 ? "free" : "premium";
      card.row.hidden = !match || (accessFilter.value !== "all" && accessFilter.value !== access) || (onlyUnread && position(card.number) >= .01);
      if (!card.row.hidden) shown++;
    });
    empty.hidden = shown > 0;
  }

  accessFilter.addEventListener("change", filterEpisodes);
  search.addEventListener("input", filterEpisodes);
  unread.addEventListener("click", () => {
    unread.setAttribute("aria-pressed", String(unread.getAttribute("aria-pressed") !== "true"));
    filterEpisodes();
  });
  sort.addEventListener("change", () => {
    const oldest = sort.value === "oldest";
    library.toggleAttribute("reversed", !oldest);
    for (const card of oldest ? ascending : descending) library.append(card.row);
  });
  document.querySelector(".library-tools").hidden = false;
  syncReading();
  async function syncAccess() {
    try {
      const response = await fetch("/unlock/status");
      if (!response.ok) return;
      unlocked = (await response.json()).unlocked === true;
      document.querySelector(".chapter-access").toggleAttribute("hidden", unlocked);
      for (const card of cards) {
        if (card.number <= 5) continue;
        const badge = card.link.querySelector(".chapter-badge");
        if (badge) {
          badge.dataset.access = unlocked ? "unlocked" : "locked";
          badge.textContent = unlocked ? "Unlocked" : "Locked";
        }
      }
      syncReading();
    } catch {}
  }
  addEventListener("pageshow", () => { syncReading(); syncAccess(); });

  const filters = Array.from(document.querySelectorAll("[data-filter]"));
  const scenes = Array.from(document.querySelectorAll(".scene-card"));
  const dialog = document.querySelector("#scene-dialog");
  const view = document.querySelector("#scene-image");
  const previous = document.querySelector("#scene-prev");
  const next = document.querySelector("#scene-next");
  let selected = 0;
  let visible = scenes;
  let trigger;

  function showScene(index) {
    selected = Math.max(0, Math.min(visible.length - 1, index));
    const scene = visible[selected].querySelector(".scene-open");
    view.src = scene.href;
    view.alt = scene.querySelector("img").alt;
    document.querySelector("#scene-title").textContent = scene.dataset.title;
    document.querySelector("#scene-count").textContent = (selected + 1) + " / " + visible.length;
    const source = document.querySelector("#scene-episode");
    source.href = "/episodes/" + scene.dataset.episode + "/";
    source.textContent = "Read Episode " + scene.dataset.episode;
    previous.disabled = selected === 0;
    next.disabled = selected + 1 === visible.length;
  }

  filters.forEach(button => button.addEventListener("click", () => {
    const category = button.dataset.filter;
    filters.forEach(filter => filter.setAttribute("aria-pressed", String(filter === button)));
    scenes.forEach(scene => { scene.hidden = category !== "All" && scene.dataset.group !== category; });
    visible = scenes.filter(scene => !scene.hidden);
  }));
  document.querySelector(".filters").hidden = false;
  if (typeof dialog.showModal === "function") {
    scenes.forEach(scene => {
      const opener = scene.querySelector(".scene-open");
      opener.addEventListener("click", event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        trigger = opener;
        showScene(visible.indexOf(scene));
        dialog.showModal();
      });
    });
    previous.addEventListener("click", () => showScene(selected - 1));
    next.addEventListener("click", () => showScene(selected + 1));
    dialog.addEventListener("keydown", event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        showScene(selected + (event.key === "ArrowRight" ? 1 : -1));
      }
    });
    dialog.addEventListener("close", () => trigger?.focus());
  }

  const share = document.querySelector("#site-share");
  const copy = document.querySelector("#copyUpiBtn");
  const contactStatus = document.querySelector("#contact-status");
  share.hidden = false;
  share.addEventListener("click", async () => {
    const data = { title: "Don’t Cross My Boundary, Gods!", url: location.origin + "/" };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        contactStatus.textContent = "Website link copied.";
      }
    } catch (error) {
      if (error.name !== "AbortError") contactStatus.textContent = data.url;
    }
  });
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(document.querySelector("#upiIdText").textContent);
        copy.textContent = "Copied";
      } catch {
        copy.textContent = "Copy failed";
      }
    });
  }
})();
