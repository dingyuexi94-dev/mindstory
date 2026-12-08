const KEY = "mindstory.portfolio.sessions.v1";
const ALLOWED = new Set(["task_start", "trial_start", "encoding_onset", "stimulus_onset", "click",
  "keyboard_select", "keyboard_navigation", "correct_select", "incorrect_select", "repeat_select",
  "trial_end", "task_complete", "focus_lost", "focus_restored", "layout_resize"]);
const CHAPTER_IDS = new Set(["stillness", "blossoms", "rivers", "echoes", "reunion"]);
const ID = /^[a-f0-9-]{36}$/i;

function validEvent(event, index) {
  if (!event || typeof event !== "object" || !ALLOWED.has(event.type) ||
      event.sequence !== index + 1 || !Number.isFinite(event.t_ms) || event.t_ms < 0 ||
      !CHAPTER_IDS.has(event.chapter) || typeof event.practice !== "boolean") return false;
  if (event.type === "trial_end") {
    return Number.isInteger(event.attempt) && typeof event.valid === "boolean" &&
      ["errors", "repeats", "hits", "targets"].every(field => Number.isInteger(event[field]) && event[field] >= 0) &&
      (event.omissions === null || Number.isInteger(event.omissions) && event.omissions >= 0) &&
      ["first_response_ms", "first_success_ms"].every(field => event[field] === null || Number.isFinite(event[field]) && event[field] >= 0);
  }
  return true;
}

export function validSession(session) {
  return !!session && typeof session.id === "string" && ID.test(session.id) && session.version === 1 &&
    Number.isInteger(session.seed) && session.seed >= 0 && session.seed <= 4294967295 &&
    Array.isArray(session.events) && session.events.length <= 20000 &&
    session.events.every((event, index) => validEvent(event, index) &&
      (index === 0 || event.t_ms >= session.events[index - 1].t_ms));
}

export function loadHistory(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (raw === null) return { sessions: [], warning: "" };
    if (raw.length > 5_000_000) throw new RangeError("Stored history is too large.");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length > 20 || !parsed.every(validSession)) {
      throw new TypeError("Invalid history.");
    }
    return { sessions: parsed, warning: "" };
  } catch {
    return { sessions: [], warning: "Saved history is unavailable or damaged. You can clear it without affecting the current session." };
  }
}

export function saveHistory(storage, session) {
  try {
    if (!validSession(session)) return false;
    const previous = loadHistory(storage);
    if (previous.warning) return false;
    const sessions = [...previous.sessions.filter(item => item.id !== session.id), session].slice(-20);
    const raw = JSON.stringify(sessions);
    if (raw.length > 5_000_000) return false;
    storage.setItem(KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export function clearHistory(storage) {
  try {
    storage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
