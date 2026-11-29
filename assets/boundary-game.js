(() => {
  const game = document.querySelector("#boundary-game");
  if (!game) return;

  const fields = Object.fromEntries(Array.from(game.querySelectorAll("[id]")).map(node => [node.id.slice(5), node]));
  const attacks = {
    arrows: { name: "Crimson Volley", color: "#f88493", speed: 1650, damage: 17 },
    spear: { name: "Celestial Spear", color: "#77d6f5", speed: 1450, damage: 22 },
    thunder: { name: "Divine Thunder", color: "#bf9dff", speed: 1240, damage: 27 },
    wrath: { name: "Cosmic Tremor", color: "#f6c574", speed: 1050, damage: 32 }
  };
  const trial = ["arrows", "spear", "arrows", "thunder", "spear", "thunder", "wrath", "spear", "wrath"];
  let health = 100;
  let score = 0;
  let streak = 0;
  let round = 0;
  let mode = "idle";
  let active = null;
  let frame;
  let nextStrike;
  let records = {};
  try {
    const saved = JSON.parse(localStorage.getItem("boundary-defense-best"));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) records = saved;
  } catch {}

  function update() {
    fields.health.textContent = health + "%";
    fields.score.textContent = score;
    fields.streak.textContent = streak;
    fields.best.textContent = Number(records[fields.pace.value]) || 0;
  }

  function reset(nextMode) {
    cancelAnimationFrame(frame);
    clearTimeout(nextStrike);
    mode = nextMode;
    active = null;
    health = 100;
    score = 0;
    streak = 0;
    round = 0;
    fields.cast.disabled = true;
    fields.pace.disabled = nextMode !== "idle";
    fields.visual.dataset.active = "false";
    delete fields.visual.dataset.result;
    update();
  }

  function tick(now) {
    if (!active) return;
    const portion = (now - active.start) / active.duration;
    fields.track.style.setProperty("--marker", Math.min(100, portion * 100) + "%");
    fields.visual.style.setProperty("--strike-x", (95 - 45 * Math.min(1, portion)) + "%");
    if (portion >= 1) settle(false);
    else frame = requestAnimationFrame(tick);
  }

  function begin(key) {
    const attack = attacks[key];
    const relaxed = fields.pace.value === "relaxed";
    const duration = attack.speed * (relaxed ? 1.55 : 1);
    const from = relaxed ? .58 : .70;
    const to = relaxed ? .93 : .90;
    fields.track.style.setProperty("--from", from * 100 + "%");
    fields.track.style.setProperty("--span", (to - from) * 100 + "%");
    fields.track.style.setProperty("--marker", "0%");
    fields.visual.style.setProperty("--strike-color", attack.color);
    fields.visual.style.setProperty("--strike-x", "95%");
    delete fields.visual.dataset.result;
    fields.visual.dataset.attack = key;
    fields.visual.dataset.active = "true";
    fields.round.textContent = mode === "trial" ? "Strike " + (round + 1) + " / " + trial.length : "Practice";
    fields.status.textContent = attack.name + " incoming.";
    fields.cast.disabled = false;
    active = { attack, start: performance.now(), duration, from, to };
    frame = requestAnimationFrame(tick);
  }

  function finish() {
    const passed = health > 0;
    const pace = fields.pace.value;
    const best = score > (Number(records[pace]) || 0);
    if (best) {
      records[pace] = score;
      try { localStorage.setItem("boundary-defense-best", JSON.stringify(records)); } catch {}
    }
    mode = "idle";
    fields.round.textContent = passed ? "Trial complete" : "Barrier breached";
    fields.status.textContent = (passed ? "The courtyard held." : "The barrier fell.") + " Final score " + score + "." + (best ? " New best!" : "");
    fields.start.textContent = "Play again";
    fields.pace.disabled = false;
    update();
  }

  function settle(blocked) {
    if (!active) return;
    const attack = active.attack;
    active = null;
    cancelAnimationFrame(frame);
    fields.cast.disabled = true;
    fields.visual.dataset.active = "false";
    fields.visual.dataset.result = blocked ? "hit" : "miss";
    if (blocked) {
      streak++;
      score += 100 + (streak - 1) * 20;
      fields.status.textContent = attack.name + " deflected." + (streak >= 3 ? " " + streak + " in a row!" : "");
    } else {
      streak = 0;
      health = Math.max(0, health - attack.damage);
      fields.status.textContent = attack.name + " hit the barrier. −" + attack.damage + "%.";
    }
    update();

    if (mode === "practice") {
      fields.pace.disabled = false;
      mode = "idle";
    } else if (++round === trial.length || health === 0) {
      finish();
    } else {
      nextStrike = setTimeout(() => begin(trial[round]), 850);
    }
  }

  function deflect() {
    if (!active) return;
    const portion = (performance.now() - active.start) / active.duration;
    settle(portion >= active.from && portion <= active.to);
  }

  fields.start.addEventListener("click", () => {
    reset("trial");
    fields.start.textContent = "Restart trial";
    begin(trial[0]);
  });
  fields.cast.addEventListener("click", deflect);
  fields.pace.addEventListener("change", update);
  game.querySelectorAll("[data-attack]").forEach(button => button.addEventListener("click", () => {
    reset("practice");
    fields.start.textContent = "Start trial";
    begin(button.dataset.attack);
  }));
  window.addEventListener("keydown", event => {
    if (event.code !== "Space" || event.repeat || !active || document.querySelector("dialog[open]")) return;
    if (event.target instanceof Element && event.target.closest("a, input, select, textarea, [contenteditable]")) return;
    if (event.target instanceof HTMLButtonElement && !game.contains(event.target)) return;
    const bounds = game.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight) return;
    event.preventDefault();
    deflect();
  });
  update();
  game.hidden = false;
})();
