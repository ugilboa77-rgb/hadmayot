// =========================================================
// measurements.js – טבלת המדידות
//   const table = createMeasurements(host, {
//     caption: "המדידות שלי",
//     columns: [{ key: "speed", label: "מהירות" }, …,
//               { key: "value", label: "מד", result: true }],
//     seriesOf: (row) => 0,          // מספר הסדרה, 0–8 (לצבע ולסימן)
//     onChange: (rows) => chart.draw(rows),
//     live,
//   });
//   table.add({ speed: 4, value: 20 })   מחזיר את השורה, עם מספר המדידה (n)
// לעמודה אפשר להוסיף format: (v) => "טקסט", כדי להציג מילה במקום ערך.
//
// המדידות לא נשמרות אחרי רענון של העמוד.
// =========================================================

import { icon } from "./icons.js";
import { markerIcon } from "./markers.js";

export function createMeasurements(host, { caption, columns, seriesOf, onChange, live }) {
  let rows = [];
  let next = 1;

  // ה-role מפורש, כי במסך צר ה-CSS הופך שורות לכרטיסים
  // והדפדפן עלול לשכוח שזו טבלה.
  host.classList.add("measurements");
  host.innerHTML = `
    <p class="measurements-empty" tabindex="-1">עדיין אין מדידות. בחרו הגדרות בהדמיה ולחצו על "רשמו מדידה".</p>
    <table role="table" hidden>
      <caption class="visually-hidden"></caption>
      <thead role="rowgroup"><tr role="row"></tr></thead>
      <tbody role="rowgroup"></tbody>
    </table>
    <div class="measurements-tools" hidden>
      <button type="button" class="btn" data-do="ask">${icon("trash")}<span>ניקוי הכול</span></button>
      <p data-confirm hidden>למחוק את כל המדידות?</p>
      <button type="button" class="btn btn-danger" data-do="clear" data-confirm hidden>כן, למחוק</button>
      <button type="button" class="btn" data-do="cancel" data-confirm hidden>ביטול</button>
    </div>`;
  const empty = host.querySelector(".measurements-empty");
  const table = host.querySelector("table");
  const body = host.querySelector("tbody");
  const tools = host.querySelector(".measurements-tools");
  const button = (name) => tools.querySelector(`[data-do="${name}"]`);

  host.querySelector("caption").textContent = caption;
  const headRow = host.querySelector("thead tr");
  for (const text of ["מס׳", "סימן", ...columns.map((c) => c.label), ""]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.setAttribute("role", "columnheader");
    if (text) th.textContent = text;
    else th.innerHTML = '<span class="visually-hidden">מחיקה</span>';
    headRow.append(th);
  }

  function cell(tag, role, label) {
    const el = document.createElement(tag);
    el.setAttribute("role", role);
    if (label) el.dataset.label = label;
    return el;
  }

  function rowElement(row) {
    const tr = cell("tr", "row");
    const num = cell("th", "rowheader", "מדידה");
    num.scope = "row";
    num.append(String(row.n));
    const mark = cell("td", "cell", "סימן");
    mark.innerHTML = markerIcon(seriesOf(row), { named: true });
    tr.append(num, mark);

    for (const column of columns) {
      const td = cell("td", "cell", column.label);
      if (column.result) td.className = "cell-result";
      const value = row[column.key];
      td.append(String(column.format ? column.format(value) : value));
      tr.append(td);
    }

    const action = cell("td", "cell");
    action.className = "cell-action";
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn btn-icon";
    del.setAttribute("aria-label", `מחיקת מדידה ${row.n}`);
    del.innerHTML = icon("trash");
    del.addEventListener("click", () => remove(row));
    action.append(del);
    tr.append(action);
    return tr;
  }

  function askClear(on) {
    tools.querySelectorAll("[data-confirm]").forEach((el) => { el.hidden = !on; });
    button("ask").hidden = on;
  }

  function render() {
    const has = rows.length > 0;
    empty.hidden = has;
    table.hidden = !has;
    tools.hidden = !has;
    askClear(false);
    body.replaceChildren(...rows.map(rowElement));
    onChange?.([...rows]);
  }

  function add(data) {
    const row = { ...data, n: next++ };
    rows.push(row);
    render();
    return row;
  }

  function remove(row) {
    const index = rows.indexOf(row);
    rows.splice(index, 1);
    if (!rows.length) next = 1;
    render();
    live?.say(`מדידה ${row.n} נמחקה.`, 0);
    // המיקוד עובר לשורה הקרובה, ולא הולך לאיבוד
    const buttons = body.querySelectorAll("button");
    (buttons[Math.min(index, buttons.length - 1)] || empty).focus();
  }

  button("ask").addEventListener("click", () => {
    askClear(true);
    button("cancel").focus();
  });
  button("cancel").addEventListener("click", () => {
    askClear(false);
    button("ask").focus();
  });
  button("clear").addEventListener("click", () => {
    rows = [];
    next = 1;
    render();
    live?.say("כל המדידות נמחקו.", 0);
    empty.focus();
  });

  render();
  return { add };
}
