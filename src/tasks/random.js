export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function shuffle(values, random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function grid(items, random, locations) {
  if (!Number.isInteger(locations) || locations < 1 || locations > 9 || items.length !== locations) {
    throw new RangeError("The board supports one to nine populated grid cells.");
  }
  return shuffle(items, random).map((item, index) => ({ ...item, index, id: `cell-${index + 1}` }));
}
