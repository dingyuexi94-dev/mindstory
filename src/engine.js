export class Journey {
  constructor(record, render, schedule, cancel, frame, measure = () => ({})) {
    Object.assign(this, { record, render, schedule, cancel, frame, measure });
    this.phase = "idle";
    this.serial = 0;
  }

  context() {
    return { chapter: this.chapter?.id, practice: this.practice,
      trial: this.trial ? this.trial.index + 1 : undefined, attempt: this.attempt };
  }

  log(type, extra) {
    return this.record(type, { ...this.context(), ...extra });
  }

  start(chapter, practice = false, completedBoards = 0) {
    this.cancel(this.timer);
    this.chapter = chapter;
    this.practice = practice;
    this.trials = practice ? chapter.trialConfig.slice(0, 2) : chapter.trialConfig;
    this.index = completedBoards;
    this.trial = undefined;
    this.attempt = undefined;
    this.log("task_start", { seed: chapter.seed, stimulus_count: chapter.count, planned_trials: this.trials.length, resumed_boards: completedBoards });
    if (this.index >= this.trials.length) this.completeTask();
    else this.prepare();
  }

  prepare() {
    this.trial = this.trials[this.index];
    this.attempt = undefined;
    this.phase = "ready";
    this.render();
  }

  launch() {
    if (this.phase !== "ready" && this.phase !== "paused") return;
    this.attempt = ++this.serial;
    this.chosen = new Set();
    this.hits = new Set();
    this.presented = undefined;
    this.firstResponse = undefined;
    this.firstSuccess = undefined;
    this.errors = 0;
    this.repeats = 0;
    const trial = this.trial;
    this.log("trial_start", {
      condition: trial.condition, trial_type: trial.type, rule: trial.rule,
      deadline_ms: trial.deadlineMs, encoding_ms: trial.encodeMs,
      layout: trial.items.map(({ id, shape, texture, color, target }) => ({ id, shape, texture, color, target })),
      cue: trial.cue,
    });
    if (trial.encodeMs) {
      this.show("encoding", "encoding_onset", () => {
        this.timer = this.schedule(() => this.reply(), trial.encodeMs);
      });
    } else {
      this.reply();
    }
  }

  show(phase, event, after) {
    this.phase = phase;
    const attempt = this.attempt;
    this.render();
    this.frame(() => {
      if (this.phase !== phase || this.attempt !== attempt) return;
      const tracked = this.log(event, this.measure());
      after(tracked);
    });
  }

  reply() {
    this.show("response", "stimulus_onset", event => {
      this.presented = event;
      this.timer = this.schedule(() => this.finish("deadline"), this.trial.deadlineMs);
    });
  }

  select(id, input, geometry = {}) {
    if (this.phase !== "response" || !this.presented) return;
    const item = this.trial.items.find(choice => choice.id === id);
    if (!item) return;
    const action = this.log(input === "keyboard" ? "keyboard_select" : "click", { target_id: id, input, ...geometry });
    const rt = action.t_ms - this.presented.t_ms;
    if (rt >= this.trial.deadlineMs) {
      this.finish("deadline");
      return;
    }
    this.firstResponse ??= rt;
    if (this.chosen.has(id)) {
      this.repeats++;
      this.log("repeat_select", { target_id: id, input });
      return;
    }
    this.chosen.add(id);
    if (item.target) {
      this.hits.add(id);
      this.firstSuccess ??= rt;
      this.log("correct_select", { target_id: id, input, rt_ms: rt, ...geometry });
    } else {
      this.errors++;
      this.log("incorrect_select", { target_id: id, input, rt_ms: rt });
    }
    if (this.hits.size === this.trial.items.filter(choice => choice.target).length) this.finish("complete");
    else this.render("selection");
  }

  finish(reason) {
    if (this.phase !== "response" && this.phase !== "encoding") return;
    this.cancel(this.timer);
    const valid = reason !== "focus_lost" && reason !== "left_task";
    const total = this.trial.items.filter(choice => choice.target).length;
    this.log("trial_end", { valid, reason, errors: this.errors, repeats: this.repeats, hits: this.hits.size,
      targets: total, omissions: valid && reason === "deadline" ? total - this.hits.size : valid ? 0 : null,
      first_response_ms: this.firstResponse ?? null, first_success_ms: this.firstSuccess ?? null,
      condition: this.trial.condition, trial_type: this.trial.type });
    this.phase = valid ? "feedback" : reason === "focus_lost" ? "paused" : "idle";
    this.render();
  }

  next() {
    if (this.phase !== "feedback") return;
    if (++this.index < this.trials.length) this.prepare();
    else this.completeTask();
  }

  completeTask() {
    this.phase = "completed";
    this.log("task_complete", { completed_trials: this.trials.length });
    this.render();
  }

  focus(active) {
    this.log(active ? "focus_restored" : "focus_lost");
    if (!active) this.finish("focus_lost");
  }

  leave() {
    this.finish("left_task");
    this.cancel(this.timer);
    this.phase = "idle";
  }
}
