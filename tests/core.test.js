import test from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS, makeChapter } from "../src/tasks/definitions.js";
import { grid, seeded } from "../src/tasks/random.js";
import { Journey } from "../src/engine.js";
import { pointerGeometry, recorder } from "../src/events.js";
import { aggregate, summarize } from "../src/metrics.js";
import { csvCell, eventsCsv, tasksCsv } from "../src/csv.js";
import { clearHistory, loadHistory, saveHistory } from "../src/storage.js";

function run(id, practice = false) {
  let now = 0, serial = 0;
  const session = { id: "00000000-0000-4000-8000-000000000001", seed: 42, version: 1, events: [] };
  const timers = new Map();
  const engine = new Journey(recorder(session, () => now, () => ({ width: 900, height: 600 })),
    () => {}, callback => { timers.set(++serial, callback); return serial; }, key => timers.delete(key),
    callback => callback());
  engine.start(makeChapter(id, 42), practice);
  engine.launch();
  return { engine, session, timers, advance: ms => { now += ms; },
    fire(ms) {
      now += ms;
      const [key, callback] = timers.entries().next().value;
      timers.delete(key);
      callback();
    } };
}

test("all five seeded boards are reproducible and bounded", () => {
  for (const chapter of CHAPTERS) for (let seed = 0; seed < 25; seed++) {
    const built = makeChapter(chapter.id, seed);
    assert.deepEqual(built, makeChapter(chapter.id, seed));
    for (const trial of built.trialConfig) {
      assert.equal(new Set(trial.items.map(item => item.id)).size, chapter.count);
      assert.equal(trial.items.filter(item => item.target).length, chapter.family === "memory" ? 3 : 1);
    }
  }
  assert.throws(() => grid(Array(10), seeded(1), 10), RangeError);
});

test("paired repeat keeps counts and deadline but changes the target cell", () => {
  const stillness = makeChapter("stillness", 42).trialConfig;
  const reunion = makeChapter("reunion", 42).trialConfig;
  stillness.forEach((trial, i) => {
    assert.equal(trial.deadlineMs, reunion[i].deadlineMs);
    assert.equal(trial.items.length, reunion[i].items.length);
    assert.notEqual(trial.items.find(item => item.target).id, reunion[i].items.find(item => item.target).id);
  });
});

test("distractor similarity varies independently; rule stays and switches balance", () => {
  const blossoms = makeChapter("blossoms", 12).trialConfig;
  assert.equal(blossoms.filter(trial => trial.condition === "similar-distractor").length, 3);
  for (const trial of blossoms) {
    assert.equal(trial.items.filter(item => !item.target && item.shape === trial.cue.shape).length,
      trial.condition === "similar-distractor" ? 1 : 0);
  }
  const river = makeChapter("rivers", 12).trialConfig;
  assert.equal(river.filter(trial => trial.type === "switch").length, 3);
  assert.equal(river.filter(trial => trial.type === "stay").length, 3);
  for (let i = 1; i < river.length; i++) assert.equal(river[i].rule !== river[i - 1].rule, river[i].type === "switch");
});

test("first response, first success, mistakes and repeats are distinct", () => {
  const { engine, session, advance } = run("stillness");
  const wrong = engine.trial.items.find(item => !item.target);
  const right = engine.trial.items.find(item => item.target);
  advance(170);
  engine.select(wrong.id, "keyboard");
  engine.select(wrong.id, "keyboard");
  advance(215);
  engine.select(right.id, "mouse", { x_rel: .3, y_rel: .6, offset: .45 });
  const result = summarize(session);
  const stats = aggregate(result.valid);
  assert.deepEqual(stats.responses, [170]);
  assert.deepEqual(stats.successes, [385]);
  assert.deepEqual([stats.errors, stats.repeats, stats.omissions], [1, 1, 0]);
  assert.equal(result.points.length, 1);
  assert.equal(result.intervals.length, 0);
  assert.equal(session.events.find(event => event.type === "keyboard_select").x_rel, undefined);
});

test("memory phases reject encoding input, and deadlines record missing targets", () => {
  const { engine, session, advance, fire } = run("echoes");
  const targets = engine.trial.items.filter(item => item.target);
  engine.select(targets[0].id, "mouse");
  assert.equal(session.events.some(event => event.type === "click"), false);
  fire(2600);
  advance(110);
  engine.select(targets[0].id, "keyboard");
  advance(240);
  engine.select(targets[1].id, "mouse");
  fire(10650);
  const result = summarize(session);
  assert.equal(result.valid[0].omissions, 1);
  assert.equal(result.intervals[0].ms, 240);
});

test("focus loss cancels encoding and replay starts a fresh attempt", () => {
  const { engine, session, timers, fire } = run("echoes");
  engine.focus(false);
  assert.equal(timers.size, 0);
  assert.equal(engine.phase, "paused");
  engine.focus(true);
  engine.launch();
  fire(2600);
  assert.equal(engine.phase, "response");
  assert.equal(engine.attempt, 2);
  const [excluded] = summarize(session).ends;
  assert.equal(excluded.valid, false);
  assert.equal(excluded.omissions, null);
});

test("leaving a task does not create a valid omission", () => {
  const { engine, session } = run("stillness");
  engine.leave();
  assert.equal(summarize(session).valid.length, 0);
  assert.equal(summarize(session).ends[0].reason, "left_task");
});

test("input at the deadline does not score or create a reaction time", () => {
  const { engine, session, advance } = run("stillness");
  advance(7500);
  engine.select(engine.trial.items.find(item => item.target).id, "mouse");
  const result = aggregate(summarize(session).valid);
  assert.equal(result.omissions, 1);
  assert.equal(result.response_median_ms, null);
});

test("practice is retained in event CSV and excluded from task CSV", () => {
  const { engine, session } = run("stillness", true);
  engine.select(engine.trial.items.find(item => item.target).id, "keyboard");
  assert.equal(summarize(session).valid.length, 0);
  assert.match(eventsCsv(session), /trial_end/);
  assert.equal(tasksCsv(session).trim().split("\r\n").length, 1);
});

test("pointer offset uses current dimensions and preserves the target center", () => {
  assert.deepEqual(pointerGeometry({ left: 10, top: 20, width: 100, height: 80 }, { x: 60, y: 60 }),
    { x_rel: .5, y_rel: .5, width_px: 100, height_px: 80, offset: 0 });
  assert.deepEqual(pointerGeometry({ width: 0, height: 10 }, { x: 0, y: 0 }), {});
});

test("damaged history is isolated and clear only accesses the new namespace", () => {
  let raw = null;
  const storage = { getItem: key => { assert.match(key, /^mindstory\.portfolio/); return raw; },
    setItem: (_, value) => { raw = value; }, removeItem: () => { raw = null; } };
  const { session, engine } = run("stillness");
  engine.select(engine.trial.items.find(item => item.target).id, "keyboard");
  assert.equal(saveHistory(storage, session), true);
  assert.equal(loadHistory(storage).sessions.length, 1);
  raw = "{";
  assert.match(loadHistory(storage).warning, /damaged/);
  assert.equal(saveHistory(storage, session), false);
  assert.equal(clearHistory(storage), true);
  assert.deepEqual(loadHistory(storage).sessions, []);
});

test("CSV escapes quotes, commas and spreadsheet formulas", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("  =1+1"), "\"'  =1+1\"");
  assert.equal(csvCell(-2), "-2");
  assert.equal(csvCell(null), "");
});
