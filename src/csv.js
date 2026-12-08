import { aggregate, summarize } from "./metrics.js";

export function csvCell(value) {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[\s\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/u.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function csv(columns, rows) {
  return [columns.join(","), ...rows.map(row => columns.map(column => csvCell(row[column])).join(","))].join("\r\n") + "\r\n";
}

export const EVENT_COLUMNS = [
  "session_id", "sequence", "t_ms", "type", "chapter", "practice", "trial", "attempt",
  "condition", "trial_type", "rule", "seed", "stimulus_count", "planned_trials", "resumed_boards", "cue", "layout",
  "encoding_ms", "deadline_ms", "input", "key", "target_id", "x_rel", "y_rel", "width_px", "height_px", "offset",
  "viewport_width", "viewport_height", "board_width", "board_height", "rt_ms", "valid", "reason", "hits", "targets", "errors", "repeats",
  "omissions", "first_response_ms", "first_success_ms", "completed_trials",
];

export function eventsCsv(session) {
  return csv(EVENT_COLUMNS, session.events.map(event => ({ ...event, session_id: session.id })));
}

export function tasksCsv(session) {
  const result = summarize(session);
  const chapters = new Set(result.formal.filter(event => event.type === "task_start").map(event => event.chapter));
  const columns = ["session_id", "chapter", "completed", "valid_trials", "excluded_attempts", "targets", "hits",
    "errors", "omissions", "repeats", "response_n", "response_median_ms", "success_n", "success_median_ms"];
  return csv(columns, [...chapters].map(chapter => {
    const values = aggregate(result.valid.filter(event => event.chapter === chapter));
    return { session_id: session.id, chapter, completed: result.completion.has(chapter),
      valid_trials: values.trials, excluded_attempts: result.ends.filter(event => event.chapter === chapter && !event.valid).length,
      ...values, response_n: values.responses.length, success_n: values.successes.length };
  }));
}

export function downloadCsv(filename, content) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
