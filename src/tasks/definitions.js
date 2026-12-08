import { grid, seeded, shuffle } from "./random.js";

export const CHAPTERS = [
  { id: "stillness", name: "Stillness", icon: "circle", family: "simple", trials: 6, count: 6,
    description: "Find the ring-marked stone among plain stones. Each board contains one ring.",
    direction: "Select the stone marked with a ring." },
  { id: "blossoms", name: "Hidden Blossoms", icon: "flower", family: "conjunction", trials: 6, count: 6,
    description: "Match a shape and a color. A distinct surface pattern repeats the color cue. Three boards contain a visually similar distractor.",
    direction: "Match the cue shape and color or its matching texture." },
  { id: "rivers", name: "Changing Rivers", icon: "diamond", family: "switching", trials: 7, count: 6,
    description: "Follow the cue to match either shape or texture. The cue may stay the same or change between boards.",
    direction: "Use the named rule on each board. Ignore the other feature." },
  { id: "echoes", name: "Echoes of the Pond", icon: "wave", family: "memory", trials: 4, count: 9,
    description: "Study three marked locations. After the markers disappear, select the locations you remember.",
    direction: "Remember the three marked positions. Then select them on the unmarked board." },
  { id: "reunion", name: "Garden Reunion", icon: "ring", family: "simple", trials: 6, count: 6,
    description: "Find the ring again on a new set of layouts. The number of stones and response window match Stillness.",
    direction: "Select the stone marked with a ring." },
];

const shapes = ["circle", "diamond", "triangle", "flower"];
const textures = ["solid", "striped", "dotted", "crossed"];

function features(shape, texture, target = false) {
  const color = { solid: "teal", striped: "gold", dotted: "jade", crossed: "clay" }[texture];
  return { shape, texture, color, target };
}

function conjunction(random, similar) {
  const [a, b, c, d] = shuffle(shapes, random);
  const [x, y, z, w] = shuffle(textures, random);
  return { cue: features(a, x), items: [
    features(a, x, true), similar ? features(a, y) : features(b, y),
    features(b, z), features(c, y), features(d, z), features(c, w),
  ] };
}

function switching(random, rule) {
  const [a, b, c, d] = shuffle(shapes, random);
  const [x, y, z, w] = shuffle(textures, random);
  return { cue: features(a, x), items: [
    features(a, y, rule === "shape"), features(b, x, rule === "texture"),
    features(b, z), features(c, y), features(d, z), features(c, w),
  ] };
}

export function makeChapter(chapterId, seed) {
  const config = CHAPTERS.find(chapter => chapter.id === chapterId);
  if (!config) throw new RangeError("Unknown chapter.");
  const random = seeded(seed);
  const conditions = shuffle([true, true, true, false, false, false], random);
  let rule = random() < .5 ? "shape" : "texture";
  const trials = Array.from({ length: config.trials }, (_, index) => {
    let items, cue = null, condition = "standard", type = "standard", activeRule = null;
    if (config.family === "simple") {
      items = [{ shape: "ring", target: true }, ...Array.from({ length: 5 }, () => ({ shape: "plain", target: false }))];
      // The paired repeat is shifted to a different cell in every corresponding trial.
      const layout = grid(items, random, config.count);
      if (chapterId === "reunion") {
        const shift = 1 + index % (config.count - 1);
        const shifted = [...layout.slice(shift), ...layout.slice(0, shift)];
        items = shifted.map((item, position) => ({ ...item, index: position, id: `cell-${position + 1}` }));
      } else {
        items = layout;
      }
    } else if (config.family === "conjunction") {
      const similar = conditions[index];
      const result = conjunction(random, similar);
      cue = result.cue;
      items = grid(result.items, random, config.count);
      condition = similar ? "similar-distractor" : "distinct-distractors";
    } else if (config.family === "switching") {
      type = index === 0 ? "baseline" : conditions[index - 1] ? "switch" : "stay";
      if (type === "switch") rule = rule === "shape" ? "texture" : "shape";
      activeRule = rule;
      const result = switching(random, rule);
      cue = result.cue;
      items = grid(result.items, random, config.count);
    } else {
      items = grid(Array.from({ length: 9 }, (_, cell) => ({
        shape: "plain", target: cell < 3,
      })), random, config.count);
    }
    return { index, items, cue, condition, type, rule: activeRule,
      encodeMs: config.family === "memory" ? 2600 : 0,
      deadlineMs: config.family === "memory" ? 11000 : 7500 };
  });
  return { ...config, seed: seed >>> 0, trialConfig: trials };
}
