const NS = "http://www.w3.org/2000/svg";

function svg(tag, props = {}, text) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(props)) el.setAttribute(key, value);
  if (text !== undefined) el.textContent = text;
  return el;
}

function plot(label) {
  const el = svg("svg", { viewBox: "0 0 460 224", class: "chart", role: "img", "aria-label": label });
  el.append(svg("title", {}, label));
  return el;
}

function point(x, y, label, radius = 4) {
  const marker = svg("circle", { cx: x, cy: y, r: radius, class: "chart-point" });
  marker.append(svg("title", {}, label));
  return marker;
}

export function histogram(values) {
  const el = plot("Histogram of first responses in valid trials");
  const upper = Math.max(500, Math.ceil(Math.max(...values) / 500) * 500);
  const step = upper / 8;
  const bins = Array(8).fill(0);
  values.forEach(value => bins[Math.min(7, Math.floor(value / step))]++);
  const maximum = Math.max(...bins);
  bins.forEach((count, index) => {
    const h = 148 * count / maximum;
    const x = 44 + index * 48;
    const bar = svg("rect", { x, y: 169 - h, width: 34, height: h, rx: 3, class: "chart-point" });
    bar.append(svg("title", {}, `${Math.round(index * step)} to ${Math.round((index + 1) * step)} ms: ${count}`));
    el.append(bar);
    if (count) el.append(svg("text", { x: x + 17, y: 164 - h, "text-anchor": "middle" }, count));
  });
  el.append(svg("path", { d: "M35 15V170H430", class: "chart-axis" }),
    svg("text", { x: 38, y: 192 }, "0"), svg("text", { x: 425, y: 192, "text-anchor": "end" }, upper + " ms"),
    svg("text", { x: 232, y: 213, "text-anchor": "middle" }, "First response"));
  return el;
}

export function intervalChart(intervals) {
  const el = plot("Intervals between consecutive correct selections within each trial");
  const maxT = Math.max(...intervals.map(item => item.t), 1);
  const maxY = Math.max(...intervals.map(item => item.ms), 1);
  el.append(svg("path", { d: "M55 18V173H432", class: "chart-axis" }),
    svg("text", { x: 55, y: 193 }, "0"),
    svg("text", { x: 430, y: 193, "text-anchor": "end" }, Math.round(maxT / 1000) + " s"),
    svg("text", { x: 6, y: 25 }, Math.round(maxY) + " ms"),
    svg("text", { x: 240, y: 215, "text-anchor": "middle" }, "Relative session time"));
  for (const item of intervals) el.append(point(55 + 375 * item.t / maxT, 173 - 148 * item.ms / maxY,
    `${Math.round(item.ms)} ms at ${(item.t / 1000).toFixed(2)} s`));
  return el;
}

export function offsetsChart(points) {
  const el = plot("Actual successful pointer selections, scaled to each target rectangle");
  el.append(svg("rect", { x: 143, y: 14, width: 174, height: 174, rx: 25, class: "chart-outline" }),
    svg("path", { d: "M230 14V188M143 101H317", class: "chart-axis" }),
    svg("text", { x: 230, y: 212, "text-anchor": "middle" }, "Relative position within target"));
  for (const event of points) el.append(point(143 + 174 * event.x_rel, 14 + 174 * event.y_rel,
    `${event.input}: offset ${event.offset.toFixed(2)}`, 4));
  return el;
}
