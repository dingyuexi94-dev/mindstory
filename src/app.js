import { CHAPTERS, makeChapter } from "./tasks/definitions.js";
import { Journey } from "./engine.js";
import { newSession, pointerGeometry, recorder } from "./events.js";
import { clearHistory, loadHistory, saveHistory } from "./storage.js";
import { dashboard } from "./dashboard.js";
import { button, mark, node } from "./dom.js";

const byId = id => document.getElementById(id);
const task = byId("task");
const seed = byId("seed");
const saveToggle = byId("save-history");
const review = byId("review-session");
const storage = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
};
let session = newSession();
let record = recorder(session);
let chapter;
let started = false;
let lastActive = true;
let saveMessage = "";
const engine = new Journey((type, data) => {
  const event = record(type, data);
  if (type === "task_complete") persist();
  return event;
}, renderTask, (callback, ms) => window.setTimeout(callback, ms), handle => window.clearTimeout(handle),
  callback => requestAnimationFrame(() => requestAnimationFrame(callback)), boardSize);

function boardSize() {
  const rect = task.querySelector(".task-board")?.getBoundingClientRect();
  return rect ? { board_width: rect.width, board_height: rect.height } : {};
}

function persist() {
  if (!saveToggle.checked || !session.events.length) return;
  saveMessage = saveHistory(storage, session) ? "Current session saved on this browser." : "This session could not be saved. Your current data are still available.";
}

function completed() {
  return new Set(session.events.filter(event => !event.practice && event.type === "task_complete").map(event => event.chapter));
}

function nextChapter() {
  const done = completed();
  return CHAPTERS.find(item => !done.has(item.id));
}

function renderMap() {
  const done = completed();
  byId("map-progress").textContent = `${done.size} / 5 chapters complete`;
  byId("chapter-map").replaceChildren(...CHAPTERS.map((item, index) => {
    const li = node("li");
    const control = button("", () => openChapter(item), "map-stop");
    control.append(node("span", String(index + 1).padStart(2, "0"), "chapter-number"), mark(item.icon),
      node("strong", item.name), node("small", done.has(item.id) ? "Complete" :
        item === nextChapter() ? "Up next" : "Chapter " + (index + 1)));
    li.append(control);
    return li;
  }));
}

function show(view, focus = true) {
  for (const id of ["garden", "task", "analytics"]) byId(id).hidden = id !== view;
  for (const link of document.querySelectorAll("[data-route]")) {
    if (link.dataset.route === view || view === "task" && link.dataset.route === "garden") {
      link.setAttribute("aria-current", "page");
    } else link.removeAttribute("aria-current");
  }
  if (view === "garden") renderMap();
  if (view === "analytics") renderAnalytics();
  if (focus) {
    window.scrollTo(0, 0);
    byId("workspace").focus({ preventScroll: true });
  }
}

function route() {
  const view = location.hash === "#analytics" ? "analytics" : "garden";
  if (!task.hidden) engine.leave();
  show(view);
}

function openChapter(item, immediatelyPractice = false) {
  if (!item) {
    location.hash = "#analytics";
    return;
  }
  chapter = item;
  started = false;
  if (location.hash !== "#garden") history.replaceState(null, "", "#garden");
  show("task");
  renderTask();
  if (immediatelyPractice) startTask(true);
}

function startTask(practice) {
  started = true;
  const paired = chapter.family === "simple";
  const index = CHAPTERS.indexOf(chapter);
  const chapterSeed = (session.seed ^ (paired ? 0x9e3779b9 : Math.imul(index + 1, 0x85ebca6b)) ^
    (practice ? 0x51a3f9e1 : 0)) >>> 0;
  const completedBoards = practice ? 0 : new Set(session.events
    .filter(event => event.chapter === chapter.id && !event.practice && event.type === "trial_end" && event.valid)
    .map(event => event.trial)).size;
  engine.start(makeChapter(chapter.id, chapterSeed), practice, completedBoards);
}

function header() {
  const bar = node("div", undefined, "heading-row task-heading");
  const text = node("div");
  text.append(node("p", `CHAPTER ${CHAPTERS.indexOf(chapter) + 1} OF 5`, "eyebrow"), node("h1", chapter.name));
  bar.append(text, button("Garden map", () => { engine.leave(); show("garden"); }));
  return bar;
}

function cueLabel(cue) {
  const color = chapter.family === "conjunction" ? cue.color : undefined;
  return [color, cue.texture, cue.shape].filter(Boolean).join(" ");
}

function board() {
  const trial = engine.trial;
  const shell = node("div", undefined, "task-board");
  const isMemory = chapter.family === "memory";
  for (const item of trial.items) {
    const shown = isMemory ? engine.phase === "encoding" && item.target : true;
    const label = isMemory ? `Position ${item.index + 1}${shown ? ", marked" : ""}` :
      `Stone ${item.index + 1}, ${cueLabel(item)}`;
    const stone = node("button", undefined, "stone");
    stone.type = "button";
    stone.dataset.cell = item.id;
    stone.setAttribute("aria-label", label);
    stone.setAttribute("aria-disabled", engine.phase === "encoding" ? "true" : "false");
    stone.tabIndex = engine.phase === "encoding" ? -1 : 0;
    stone.append(mark(shown ? isMemory ? "ring" : item.shape : "plain", shown ? item.texture : null));
    stone.addEventListener("click", event => {
      const mode = event.detail === 0 ? "keyboard" : event.pointerType || "mouse";
      const geometry = mode === "keyboard" ? {} : pointerGeometry(stone.getBoundingClientRect(), { x: event.clientX, y: event.clientY });
      engine.select(item.id, mode, geometry);
    });
    stone.addEventListener("keydown", event => {
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
      if (delta === undefined) return;
      event.preventDefault();
      engine.log("keyboard_navigation", { input: "keyboard", key: event.key, target_id: item.id });
      shell.children[Math.max(0, Math.min(trial.items.length - 1, item.index + delta))].focus();
    });
    shell.append(stone);
  }
  return shell;
}

function feedbackText() {
  const last = session.events.findLast(event => event.type === "trial_end");
  return last.reason === "deadline"
    ? `Time window ended. ${last.hits} of ${last.targets} targets found.`
    : `Board complete. ${last.hits} of ${last.targets} targets found.`;
}

function renderTask(update) {
  if (update === "selection") {
    for (const stone of task.querySelectorAll(".stone")) {
      const hit = engine.hits.has(stone.dataset.cell);
      const chose = engine.chosen.has(stone.dataset.cell);
      stone.classList.toggle("hit", hit);
      stone.classList.toggle("miss", chose && !hit);
      const base = stone.getAttribute("aria-label").split(", selected")[0];
      stone.setAttribute("aria-label", base + (chose ? `, selected ${hit ? "correctly" : "incorrectly"}` : ""));
    }
    byId("interaction-status").textContent = `${engine.hits.size} targets found. ${engine.errors} incorrect selections.`;
    return;
  }
  task.replaceChildren(header());
  const content = node("article", undefined, "panel task-panel");
  task.append(content);
  if (!started) {
    const heading = node("h2", "Before you begin");
    heading.tabIndex = -1;
    content.append(heading, node("p", chapter.description),
      node("p", chapter.direction, "muted"), node("p", "Use a mouse, tap a stone, or use Tab and Enter or Space. Arrow keys move inside the board.", "muted"));
    content.append(node("p", chapter.family === "memory"
      ? "Study for 2.6 seconds, then select the positions within 11 seconds."
      : "Each board ends on the correct selection or after 7.5 seconds.", "muted"));
    const actions = node("div", undefined, "actions");
    actions.append(button("Practice", () => startTask(true)));
    const done = completed().has(chapter.id);
    const locked = chapter !== nextChapter();
    const formal = button(done ? "Chapter completed" : "Start chapter", () => startTask(false), "primary");
    formal.disabled = done || locked;
    actions.append(formal);
    content.append(actions);
    if (locked && !done) content.append(node("p", "Complete the previous chapters to unlock formal play. Practice is available now.", "muted"));
    heading.focus({ preventScroll: true });
    return;
  }
  if (engine.phase === "idle") return;

  const label = engine.phase === "completed" ? (engine.practice ? "Practice complete" : "Chapter complete") :
    `${engine.practice ? "Practice" : "Formal task"} · Board ${engine.index + 1} of ${engine.trials.length}`;
  content.append(node("p", label, "eyebrow"));
  const progress = node("progress");
  progress.max = engine.trials.length;
  progress.value = Math.min(engine.trials.length, engine.index + (engine.phase === "feedback" ? 1 : 0));
  progress.setAttribute("aria-label", "Boards completed");
  content.append(progress);
  const actions = node("div", undefined, "actions");
  switch (engine.phase) {
    case "ready":
      content.append(node("h2", "Ready for the next board?"), node("p", chapter.direction));
      actions.append(button("Show board", () => engine.launch(), "primary"));
      break;
    case "paused":
      content.append(node("h2", "Board paused"), node("p", "Focus was lost. This attempt is excluded. Continue to replay the board."));
      actions.append(button("Replay board", () => engine.launch(), "primary"));
      break;
    case "encoding":
    case "response": {
      const trial = engine.trial;
      const heading = node("h2", engine.phase === "encoding" ? "Study the marked stones" :
        chapter.family === "memory" ? "Select the remembered positions" :
          trial.rule ? `Match by ${trial.rule}` : chapter.direction);
      heading.tabIndex = -1;
      content.append(heading);
      if (trial.cue) {
        const cue = node("div", undefined, "cue");
        cue.append(mark(trial.cue.shape, trial.cue.texture), node("span", `Cue: ${cueLabel(trial.cue)}`));
        content.append(cue);
      }
      content.append(board());
      const status = node("p", undefined, "muted");
      status.id = "interaction-status";
      status.setAttribute("role", "status");
      content.append(status);
      // Keep keyboard focus inside the task as stage elements are replaced.
      if (engine.phase === "response") heading.focus({ preventScroll: true });
      break;
    }
    case "feedback":
      content.append(node("h2", feedbackText()), node("p", "Take a breath before continuing.", "muted"));
      actions.append(button(engine.index + 1 === engine.trials.length ? "Finish chapter" : "Continue", () => engine.next(), "primary"));
      break;
    case "completed":
      content.append(node("h2", engine.practice ? "You finished the practice boards" : `You completed ${chapter.name}`),
        node("p", engine.practice ? "Practice events stay out of the formal metrics." :
          "Review the session or continue along the garden path.", "muted"));
      if (engine.practice) actions.append(button("Chapter instructions", () => openChapter(chapter), "primary"));
      else {
        actions.append(button(nextChapter() ? "Next chapter" : "View session analytics", () => openChapter(nextChapter()), "primary"));
        if (nextChapter()) actions.append(button("View session analytics", () => { location.hash = "#analytics"; }));
      }
      break;
  }
  if (actions.childElementCount) {
    content.append(actions);
    actions.querySelector("button").focus({ preventScroll: true });
  }
}

function renderAnalytics(selected = review.value) {
  const saved = loadHistory(storage);
  const others = saved.sessions.filter(item => item.id !== session.id);
  review.replaceChildren(new Option("Current session", session.id),
    ...others.map((item, index) => new Option(`Saved session ${index + 1} · ${item.id.slice(0, 8)}`, item.id)));
  const active = others.find(item => item.id === selected) || session;
  review.value = active.id;
  byId("storage-status").textContent = saved.warning || saveMessage ||
    "Data stay in this tab by default. Save is opt-in and checkpoints are written at task completion.";
  dashboard(active, byId("dashboard"));
}

seed.value = session.seed;
byId("seed-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = seed.valueAsNumber;
  if (!Number.isInteger(value) || value < 0 || value > 4294967295) return;
  if (session.events.length && !confirm("Start a new session and discard unsaved activity?")) return;
  engine.leave();
  engine.serial = 0;
  session = newSession();
  session.seed = value;
  record = recorder(session);
  saveToggle.checked = false;
  saveMessage = "";
  show("garden");
});
byId("begin").addEventListener("click", () => openChapter(nextChapter()));
byId("hero-practice").addEventListener("click", () => openChapter(CHAPTERS[0], true));
byId("access-button").addEventListener("click", () => {
  byId("access").hidden = !byId("access").hidden;
  byId("access-button").setAttribute("aria-expanded", String(!byId("access").hidden));
});
for (const id of ["large", "contrast", "motion"]) {
  byId(id).addEventListener("change", () => document.documentElement.classList.toggle(id, byId(id).checked));
}
saveToggle.addEventListener("change", () => {
  saveMessage = saveToggle.checked ? "Saving enabled for this session." : "Saving turned off. Existing history stays until cleared.";
  persist();
  renderAnalytics();
});
byId("clear-history").addEventListener("click", () => {
  if (!confirm("Clear all MindStory saved history on this browser? The current session will stay open.")) return;
  saveToggle.checked = false;
  saveMessage = clearHistory(storage) ? "Saved history cleared." : "Saved history could not be cleared.";
  renderAnalytics(session.id);
});
review.addEventListener("change", () => renderAnalytics());
for (const link of document.querySelectorAll('header a[href="#garden"]')) {
  link.addEventListener("click", event => {
    if (location.hash !== "#garden") return;
    event.preventDefault();
    route();
  });
}
window.addEventListener("hashchange", route);
for (const name of ["blur", "focus", "visibilitychange"]) {
  const owner = name === "visibilitychange" ? document : window;
  owner.addEventListener(name, () => {
    const active = name !== "blur" && !document.hidden && document.hasFocus();
    if (active === lastActive) return;
    lastActive = active;
    if (!task.hidden && started && engine.chapter && engine.phase !== "idle") engine.focus(active);
  });
}
window.addEventListener("resize", () => {
  if (!task.hidden && started && engine.chapter && engine.phase !== "idle") engine.log("layout_resize", boardSize());
});
route();
