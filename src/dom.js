export function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function button(text, handler, className = "secondary") {
  const control = node("button", text, className);
  control.type = "button";
  control.addEventListener("click", handler);
  return control;
}

export function table(headers, rows) {
  const wrapper = node("div", undefined, "table-wrap");
  const element = node("table");
  const header = element.createTHead().insertRow();
  for (const entry of headers) {
    const cell = node("th", entry);
    cell.scope = "col";
    header.append(cell);
  }
  const body = element.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.append(node("td", value ?? "—"));
  }
  wrapper.append(element);
  return wrapper;
}

export function mark(shape, texture) {
  const symbol = node("span", undefined, `mark ${shape || "plain"} ${texture || ""}`);
  symbol.setAttribute("aria-hidden", "true");
  return symbol;
}
