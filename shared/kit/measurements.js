// =========================================================
// measurements.js – טבלת המדידות
//   const table = createMeasurements(host, {
//     title: "המחולל",             // שם ההדמיה, מופיע מעל הטבלה המועתקת
//     storageKey: "generator",      // שם קבוע ושונה לכל הדמיה, לשמירה בדפדפן
//     caption: "המדידות שלי",
//     columns: [{ key: "speed", label: "מהירות" }, …,
//               { key: "value", label: "מד", result: true }],
//     seriesOf: (row) => 0,          // מספר הסדרה, 0–8 (לצבע ולסימן)
//     onChange: (rows) => chart.draw(rows),
//     live,
//   });
//   table.add({ speed: 4, value: 20 })   מחזיר את השורה, עם מספר המדידה (n)
// לעמודה אפשר להוסיף format: (v) => "טקסט", כדי להציג מילה במקום ערך.
// table.refresh()  מציג מחדש את הכותרות והשורות, אחרי שינוי ב-label או ב-format
//                  של עמודה (למשל כשמחליפים יחידת מידה).
//
// המדידות נשמרות ברענון (ראו storage.js). "ניקוי הכול" מוחק גם את השמירה.
// "העתקת הטבלה" מעתיקה טבלה אמיתית, להדבקה ב-Google Docs או ב-Word.
// =========================================================

import { copyRich } from "./copy.js";
import { icon } from "./icons.js";
import { markerIcon } from "./markers.js";
import { load, save } from "./storage.js";

export function createMeasurements(host, { title, storageKey, caption, columns, seriesOf, onChange, live }) {
  const key = `${storageKey}:measurements`;
  const show = (column, row) => {
    const value = row[column.key];
    return String(column.format ? column.format(value) : value);
  };

  // שמירה פגומה, או כזו שלא מתאימה להדמיה, לא נטענת
  const isValid = (row) =>
    Number.isInteger(row?.n) && row.n > 0 && seriesOf(row) >= 0 &&
    columns.every((c) => (c.format ? c.format(row[c.key]) !== undefined : Number.isFinite(row[c.key])));

  const saved = load(key);
  let rows = Array.isArray(saved) && saved.every(isValid) ? saved : [];
  let next = Math.max(0, ...rows.map((row) => row.n)) + 1;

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
      <button type="button" class="btn" data-do="copy">${icon("copy")}<span>העתקת הטבלה</span></button>
      <button type="button" class="btn" data-do="ask">${icon("trash")}<span>ניקוי הכול</span></button>
      <p data-confirm hidden>למחוק את כל המדידות?</p>
      <button type="button" class="btn btn-danger" data-do="clear" data-confirm hidden>כן, למחוק</button>
      <button type="button" class="btn" data-do="cancel" data-confirm hidden>ביטול</button>
      <p class="measurements-note" role="status"></p>
    </div>`;
  const empty = host.querySelector(".measurements-empty");
  const table = host.querySelector("table");
  const body = host.querySelector("tbody");
  const tools = host.querySelector(".measurements-tools");
  const note = host.querySelector(".measurements-note");
  const button = (name) => tools.querySelector(`[data-do="${name}"]`);

  host.querySelector("caption").textContent = caption;
  const headRow = host.querySelector("thead tr");
  function heads() {
    headRow.replaceChildren();
    for (const text of ["מס׳", "סימן", ...columns.map((c) => c.label), ""]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.setAttribute("role", "columnheader");
      if (text) th.textContent = text;
      else th.innerHTML = '<span class="visually-hidden">מחיקה</span>';
      headRow.append(th);
    }
  }
  heads();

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
      td.append(show(column, row));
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
    note.textContent = "";
    askClear(false);
    body.replaceChildren(...rows.map(rowElement));
    onChange?.([...rows]);
  }

  function store() {
    save(key, rows.length ? rows : null);
  }

  // הטבלה להעתקה. ב-HTML העמודות בסדר הפוך, והטבלה עצמה משמאל לימין:
  // כך אחרי הדבקה ב-Docs וב-Word העמודה הראשונה מופיעה בצד ימין.
  // בטקסט הרגיל הסדר רגיל, והעמודות מופרדות בטאב.
  function copyContent() {
    const lines = [
      ["מס׳", ...columns.map((c) => c.label)],
      ...rows.map((row) => [String(row.n), ...columns.map((c) => show(c, row))]),
    ];
    const box = document.createElement("div");
    const heading = document.createElement("p");
    heading.dir = "rtl";
    heading.style.textAlign = "right";
    const bold = document.createElement("b");
    bold.textContent = title;
    heading.append(bold);

    const copy = document.createElement("table");
    copy.dir = "ltr";
    copy.setAttribute("border", "1");
    copy.style.borderCollapse = "collapse";
    lines.forEach((line, index) => {
      const tr = copy.insertRow();
      for (const text of [...line].reverse()) {
        const el = document.createElement(index === 0 ? "th" : "td");
        el.dir = "rtl";
        el.style.cssText = "border: 1px solid #74839A; padding: 4px 8px; text-align: right;";
        el.textContent = text;
        tr.append(el);
      }
    });
    box.append(heading, copy);
    return { html: box.innerHTML, text: [title, ...lines.map((line) => line.join("\t"))].join("\n") };
  }

  function add(data) {
    const row = { ...data, n: next++ };
    rows.push(row);
    store();
    render();
    return row;
  }

  function remove(row) {
    const index = rows.indexOf(row);
    rows.splice(index, 1);
    if (!rows.length) next = 1;
    store();
    render();
    live?.say(`מדידה ${row.n} נמחקה.`, 0);
    // המיקוד עובר לשורה הקרובה, ולא הולך לאיבוד
    const buttons = body.querySelectorAll("button");
    (buttons[Math.min(index, buttons.length - 1)] || empty).focus();
  }

  button("copy").addEventListener("click", async () => {
    note.textContent = "";
    const { html, text } = copyContent();
    note.textContent = (await copyRich(html, text))
      ? "הטבלה הועתקה. עכשיו הדביקו אותה במסמך שלכם (Ctrl+V)."
      : "הדפדפן חסם את ההעתקה. סמנו את הטבלה ולחצו Ctrl+C.";
  });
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
    store();
    render();
    live?.say("כל המדידות נמחקו.", 0);
    empty.focus();
  });

  function refresh() {
    heads();
    render();
  }

  render();
  return { add, refresh };
}
