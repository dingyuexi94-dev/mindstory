export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const i = Math.floor(sorted.length / 2);
  return sorted.length ? (sorted[i] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : null;
}

export function summarize(session) {
  const formal = session.events.filter(event => event.practice === false);
  const ends = formal.filter(event => event.type === "trial_end");
  const valid = ends.filter(event => event.valid === true);
  const validAttempts = new Set(valid.map(event => event.attempt));
  const successes = formal.filter(event => event.type === "correct_select" && validAttempts.has(event.attempt));
  const byAttempt = new Map();
  const intervals = [];
  for (const hit of successes) {
    if (byAttempt.has(hit.attempt)) {
      intervals.push({ chapter: hit.chapter, t: hit.t_ms, ms: hit.t_ms - byAttempt.get(hit.attempt) });
    }
    byAttempt.set(hit.attempt, hit.t_ms);
  }
  const completion = new Set(formal.filter(event => event.type === "task_complete").map(event => event.chapter));
  return { formal, ends, valid, successes, intervals, completion,
    points: successes.filter(event => Number.isFinite(event.x_rel) && Number.isFinite(event.y_rel)
      && Number.isFinite(event.offset) && event.input !== "keyboard") };
}

export function aggregate(attempts) {
  const responses = attempts.map(trial => trial.first_response_ms).filter(Number.isFinite);
  const successes = attempts.map(trial => trial.first_success_ms).filter(Number.isFinite);
  const sum = key => attempts.reduce((total, trial) => total + trial[key], 0);
  return { trials: attempts.length, responses, successes, errors: sum("errors"), repeats: sum("repeats"),
    targets: sum("targets"), hits: sum("hits"), omissions: sum("omissions"),
    response_median_ms: median(responses), success_median_ms: median(successes) };
}
