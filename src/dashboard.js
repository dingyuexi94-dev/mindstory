import { CHAPTERS } from "./tasks/definitions.js";
import { aggregate, summarize } from "./metrics.js";
import { button, node, table } from "./dom.js";
import { histogram, intervalChart, offsetsChart } from "./charts.js";
import { downloadCsv, eventsCsv, tasksCsv } from "./csv.js";

const ms = value => value === null ? "—" : Math.round(value) + " ms";
const chapterName = id => CHAPTERS.find(chapter => chapter.id === id)?.name ?? "—";
const condition = (aggregate, count) => aggregate.trials ? count : "—";

function panel(title, explanation) {
  const el = node("section", undefined, "panel");
  el.append(node("h3", title), node("p", explanation, "muted"));
  return el;
}

function chart(title, note, data, render) {
  const el = panel(title, note);
  el.append(data.length ? render(data) : node("p", "No eligible events recorded yet.", "empty"));
  return el;
}

export function dashboard(session, mount) {
  mount.replaceChildren();
  const report = summarize(session);
  const all = aggregate(report.valid);
  const metrics = node("div", undefined, "metrics");
  const cards = [["Chapters complete", `${report.completion.size} / 5`],
    ["Valid trials", all.trials], ["Errors / omissions", all.trials ? `${all.errors} / ${all.omissions}` : "—"],
    ["Median first response", ms(all.response_median_ms)]];
  for (const [label, value] of cards) {
    const card = node("div", undefined, "metric");
    card.append(node("span", label), node("strong", String(value)));
    metrics.append(card);
  }
  if (session.events.length) {
    const exports = node("div", undefined, "actions exports");
    exports.append(button("Download task CSV", () => downloadCsv("mindstory-tasks.csv", tasksCsv(session))),
      button("Download event CSV", () => downloadCsv("mindstory-events.csv", eventsCsv(session))));
    mount.append(exports);
  }
  mount.append(metrics);
  const status = panel("Chapter results", "Formal valid trials only for counts and medians. Invalid attempts are listed separately.");
  status.append(table(["Chapter", "Status", "Valid", "Excluded", "Hits / targets", "Errors", "Omissions", "First response", "First success"],
    CHAPTERS.map(chapter => {
      const stats = aggregate(report.valid.filter(item => item.chapter === chapter.id));
      const started = report.formal.some(item => item.type === "task_start" && item.chapter === chapter.id);
      return [chapter.name, report.completion.has(chapter.id) ? "Complete" : started ? "Started" : "Not started",
        stats.trials, report.ends.filter(item => item.chapter === chapter.id && !item.valid).length,
        stats.trials ? `${stats.hits} / ${stats.targets}` : "—", condition(stats, stats.errors),
        condition(stats, stats.omissions), ms(stats.response_median_ms), ms(stats.success_median_ms)];
    })));
  mount.append(status);
  const charts = node("div", undefined, "chart-grid");
  charts.append(
    chart("First response distribution", `First eligible selection from response onset. Responded trials only (n = ${all.responses.length}).`, all.responses, histogram),
    chart("Successful selection intervals", "Time between consecutive hits in the same trial. Single-target trials contribute no intervals.", report.intervals, intervalChart),
    chart("Target click positions", "Successful pointer selections only. Points show measured positions relative to each target; the center has offset 0.", report.points, offsetsChart));
  const offsets = charts.lastElementChild;
  if (report.points.length) offsets.append(node("p",
    `Median normalized offset: ${medianOffset(report.points)} · n = ${report.points.length}`, "muted"));
  mount.append(charts);
  const comparisons = panel("Compare task conditions", "Medians use available responses in each row. Baseline switch trials are excluded; comparisons are descriptive.");
  const selections = [
    ["Rule stays", "rivers", e => e.trial_type === "stay"], ["Rule switches", "rivers", e => e.trial_type === "switch"],
    ["Similar distractor", "blossoms", e => e.condition === "similar-distractor"],
    ["Distinct distractors", "blossoms", e => e.condition === "distinct-distractors"],
    ["Stillness", "stillness", () => true], ["Garden Reunion", "reunion", () => true],
  ];
  const rows = selections.map(([label, id, predicate]) => {
    const stats = aggregate(report.valid.filter(item => item.chapter === id && predicate(item)));
    return [label, stats.trials, stats.responses.length, ms(stats.response_median_ms),
      ms(stats.success_median_ms), condition(stats, stats.errors), condition(stats, stats.omissions)];
  });
  comparisons.append(table(["Condition", "Valid n", "Responded n", "First response", "First success", "Errors", "Omissions"], rows));
  const differences = [["Switch − stay", 0, 1], ["Reunion − Stillness", 4, 5]];
  for (const [label, a, b] of differences) {
    const before = aggregate(report.valid.filter(event => event.chapter === selections[a][1] && selections[a][2](event)));
    const after = aggregate(report.valid.filter(event => event.chapter === selections[b][1] && selections[b][2](event)));
    const difference = before.response_median_ms === null || after.response_median_ms === null
      ? "—" : ms(after.response_median_ms - before.response_median_ms);
    comparisons.append(node("p", `${label}, median first response: ${difference}`, "muted"));
  }
  mount.append(comparisons);
  const events = panel("Event log and exports", "Practice and invalid attempts remain visible in the event log and event CSV. Task CSV contains formal aggregates.");
  if (!session.events.length) events.append(node("p", "Play a chapter to populate the event log.", "empty"));
  else {
    const detail = node("details");
    detail.append(node("summary", `View ${session.events.length} recorded events`));
    const selectors = node("div", undefined, "actions");
    const results = node("div");
    let page = 0;
    const draw = () => {
      const start = page * 50;
      results.replaceChildren(node("p", `Events ${start + 1}–${Math.min(start + 50, session.events.length)}`, "muted"),
        table(["#", "Time (ms)", "Event", "Chapter", "Trial / attempt", "Mode", "Details"],
          session.events.slice(start, start + 50).map(({ sequence, t_ms, type, chapter, trial, attempt, practice, ...rest }) =>
            [sequence, t_ms.toFixed(1), type, chapterName(chapter), trial ? `${trial} / ${attempt ?? "—"}` : "—",
              practice ? "Practice" : "Formal", JSON.stringify(rest)])));
      previous.disabled = page === 0;
      next.disabled = start + 50 >= session.events.length;
    };
    const previous = button("Previous 50", () => { page--; draw(); });
    const next = button("Next 50", () => { page++; draw(); });
    selectors.append(previous, next);
    detail.append(selectors, results);
    draw();
    events.append(detail);
  }
  mount.append(events);
}

function medianOffset(points) {
  const values = points.map(point => point.offset).sort((a, b) => a - b);
  return ((values[Math.floor(values.length / 2)] + values[Math.floor((values.length - 1) / 2)]) / 2).toFixed(2);
}
