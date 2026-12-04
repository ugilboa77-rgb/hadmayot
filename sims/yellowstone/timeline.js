// =========================================================
// timeline.js – קו הזמן בתוך ההדמיה (רכיב של הדמיה זו בלבד)
//
// כמה פאנלים קטנים, אחד מתחת לשני, על ציר שנים משותף.
// לכל פאנל ציר אנכי משלו (בלי ציר כפול).
// - ציר השנים עולה משמאל לימין, כמו כל הסקאלות במאגר.
// - הקו מצויר רק עד השנה הנוכחית: הוא לא מגלה מה יקרה.
// - שם כל סדרה ליד הקצה של הקו, וגם סגנון קו שונה (רציף, מקווקו, נקודות),
//   כדי שהמידע לא יעבור בצבע בלבד. הטקסט עצמו בצבע טקסט רגיל.
// - קווים אנכיים דקים בשנים של התערבויות.
// - לכל פאנל כפתור "הצגה כטבלה" (כל 10 שנים), חלופה לקורא מסך.
// - רמה 4: אזור מוצלל ("עתיד: רק מודל"), קווים דקים ושקופים (5 הרצות, השוואות)
//   ונקודות של ספירות אמיתיות.
// הציור נעשה בפיקסלים אמיתיים (ולא viewBox שמתכווץ), כדי שהטקסט יישאר בגודל קריא.
//
//   const tl = createTimeline(host, { start: 1900, end: 2060, panels: [...] });
//   tl.update({ states, year, marks: [{ year: 1926, kind: "scenario" }, { year: 1995, kind: "student" }] });
//   panel: { title, max, ticks: [0, 50, 100], series: [{ label, color, value: (s) => number }] }
//   בסדרה אפשר גם tableLabel ו-tableValue: מה שמופיע בטבלה, אם הוא שונה מהקו (למשל בונים במושבות)
//   בפאנל אפשר גם dots: [{ year, value, below }] – ספירות אמיתיות (מעוין). below: "פחות מ-"
//   ב-update אפשר גם:
//     ghosts: [{ states, upTo, kind: "five" | "compare" }]  קווים דקים ושקופים, עד השנה upTo
//     shade: { from: 2025, label: "עתיד: רק מודל" }        אזור מוצלל מהשנה from ועד הסוף
// =========================================================

const NS = "http://www.w3.org/2000/svg";
const DASHES = ["", "9 6", "2 5", "12 4 2 4"];   // רציף, מקווקו, נקודות, קו־נקודה
const PANEL_H = 118;                             // גובה פאנל בפיקסלים
const PAD = { top: 12, bottom: 26, left: 40, right: 74 };

const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const fmt = (v) => (Math.round(v * 10) / 10).toLocaleString("he-IL");

let count = 0;

export function createTimeline(host, { start, end, panels }) {
  const id = `tl-${++count}`;
  const box = document.createElement("div");
  box.className = "tl";
  host.append(box);

  let last = null;          // הנתונים של העדכון האחרון, לציור מחדש בשינוי רוחב
  let width = 0;

  const parts = panels.map((panel, i) => {
    const fig = document.createElement("figure");
    fig.className = "tl-panel";
    const head = document.createElement("div");
    head.className = "tl-head";
    const cap = document.createElement("figcaption");
    cap.className = "tl-title";
    cap.id = `${id}-t${i}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn tl-btn";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", `${id}-tab${i}`);
    btn.textContent = "הצגה כטבלה";
    head.append(cap, btn);
    const svg = svgEl("svg", { class: "tl-svg", "aria-hidden": "true", focusable: "false", direction: "ltr" });
    const tableBox = document.createElement("div");
    tableBox.className = "tl-table";
    tableBox.id = `${id}-tab${i}`;
    tableBox.hidden = true;
    btn.addEventListener("click", () => {
      tableBox.hidden = !tableBox.hidden;
      btn.setAttribute("aria-expanded", String(!tableBox.hidden));
      btn.textContent = tableBox.hidden ? "הצגה כטבלה" : "הסתרת הטבלה";
      if (!tableBox.hidden && last) drawTable(i);
    });
    fig.append(head, svg, tableBox);
    box.append(fig);
    return { fig, cap, svg, tableBox, panel };
  });

  /** הפאנלים שמוצגים, ואילו סדרות בכל אחד (משתנה לפי הרמה) */
  function setPanels(list) {
    list.forEach((panel, i) => { parts[i].panel = panel; });
    parts.forEach((p, i) => { p.fig.hidden = i >= list.length || !list[i]; });
    if (last) draw();
  }

  const firstShown = () => parts.find((p) => !p.fig.hidden)?.panel;

  function draw() {
    if (!last || !width) return;
    parts.forEach((part) => { if (!part.fig.hidden) drawPanel(part); });
    parts.forEach((part, i) => { if (!part.fig.hidden && !part.tableBox.hidden) drawTable(i); });
  }

  function drawPanel({ svg, cap, panel }) {
    const { states, year, marks = [], ghosts = [], shade = null } = last;
    cap.textContent = panel.title;
    const W = width, H = PANEL_H;
    const x0 = PAD.left, x1 = W - PAD.right, y0 = H - PAD.bottom, y1 = PAD.top;
    const X = (yr) => x0 + (x1 - x0) * (yr - start) / (end - start);
    const Y = (v) => y0 - (y0 - y1) * Math.max(0, Math.min(1, v / panel.max));
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();

    // אזור מוצלל: העתיד שיש בו רק מודל
    if (shade) {
      svg.append(svgEl("rect", { class: "tl-shade", x: X(shade.from), y: y1 - 4, width: x1 - X(shade.from), height: y0 - y1 + 4 }));
      // התווית רק כשיש לה מקום. בכל מקרה יש גם מקרא מתחת לקו הזמן
      if (shade.label && panel === firstShown() && x1 - X(shade.from) > 120) {
        const t = svgEl("text", { class: "tl-shade-label", x: X(shade.from) + 6, y: y1 + 12 });
        t.textContent = shade.label;
        svg.append(t);
      }
    }

    // רשת וציר אנכי
    for (const t of panel.ticks) {
      svg.append(svgEl("line", { class: t === 0 ? "tl-axis" : "tl-grid", x1: x0, x2: x1, y1: Y(t), y2: Y(t) }));
      const lab = svgEl("text", { class: "tl-tick", x: x0 - 6, y: Y(t) + 5, "text-anchor": "end" });
      lab.textContent = fmt(t);
      svg.append(lab);
    }
    // ציר השנים: כל 20 שנה
    for (let yr = start; yr <= end; yr += 20) {
      svg.append(svgEl("line", { class: "tl-tickmark", x1: X(yr), x2: X(yr), y1: y0, y2: y0 + 4 }));
      const lab = svgEl("text", { class: "tl-tick", x: X(yr), y: H - 6, "text-anchor": "middle" });
      lab.textContent = String(yr);
      // ברוחב צר מראים רק חלק מהשנים, כדי שלא יתנגשו
      if (W < 520 && (yr - start) % 40 !== 0) lab.setAttribute("visibility", "hidden");
      svg.append(lab);
    }
    // התערבויות: קו אנכי דק
    // אירוע של התרחיש: נקודות. התערבות של התלמיד: מקווקו בצבע אחר
    for (const m of marks) if (m.year <= year) svg.append(svgEl("line", { class: `tl-mark tl-mark-${m.kind}`, x1: X(m.year), x2: X(m.year), y1: y1 - 4, y2: y0 }));
    // השנה הנוכחית
    svg.append(svgEl("line", { class: "tl-now", x1: X(year), x2: X(year), y1: y1 - 4, y2: y0 }));

    // קווים דקים ושקופים: 5 הרצות עם מזג אוויר אחר, והרצות שנשמרו להשוואה
    for (const g of ghosts) {
      const upTo = g.upTo ?? year;
      const gs = g.states.filter((s) => s.year <= upTo);
      panel.series.forEach((ser, k) => {
        const d = gs.map((s, j) => `${j ? "L" : "M"}${X(s.year).toFixed(1)} ${Y(ser.value(s)).toFixed(1)}`).join("");
        const path = svgEl("path", { class: `tl-ghost tl-ghost-${g.kind}`, d, style: `stroke:${ser.color}` });
        if (DASHES[k]) path.setAttribute("stroke-dasharray", DASHES[k]);
        svg.append(path);
      });
    }

    // ספירות אמיתיות: מעוין חלול בצבע טקסט, רק עד השנה הנוכחית
    for (const dot of panel.dots || []) {
      if (dot.year > year) continue;
      const cx = X(dot.year), cy = Y(dot.value), r = 5.5;
      svg.append(svgEl("path", { class: "tl-dot", d: `M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z` }));
      // "פחות מ-": חץ קטן למטה
      if (dot.below) svg.append(svgEl("path", { class: "tl-dot-arrow", d: `M${cx} ${cy + r + 1}V${cy + r + 11}M${cx - 3.5} ${cy + r + 7}L${cx} ${cy + r + 11}L${cx + 3.5} ${cy + r + 7}` }));
    }

    // הקווים, עד השנה הנוכחית בלבד
    const shown = states.filter((s) => s.year <= year);
    const ends = [];
    panel.series.forEach((ser, k) => {
      const d = shown.map((s, j) => `${j ? "L" : "M"}${X(s.year).toFixed(1)} ${Y(ser.value(s)).toFixed(1)}`).join("");
      const path = svgEl("path", { class: "tl-line", d, style: `stroke:${ser.color}` });
      if (DASHES[k]) path.setAttribute("stroke-dasharray", DASHES[k]);
      svg.append(path);
      const lastS = shown[shown.length - 1];
      if (lastS) ends.push({ y: Y(ser.value(lastS)), label: ser.label, color: ser.color, k });
    });
    // שמות הסדרות ליד הקצה, בלי התנגשות
    // מלמעלה למטה, 17 פיקסלים לפחות בין שמות. אם הם יוצאים מתחת לציר, כל הקבוצה עולה
    ends.sort((a, b) => a.y - b.y);
    ends.forEach((e, j) => { e.ly = j ? Math.max(e.y, ends[j - 1].ly + 17) : e.y; });
    for (let j = ends.length - 1; j >= 0; j--) {
      const limit = j === ends.length - 1 ? y0 : ends[j + 1].ly - 17;
      if (ends[j].ly > limit) ends[j].ly = limit;
    }
    ends.forEach((e) => {
      const ly = e.ly;
      const sx = X(year) + 6;
      // דוגמת קו קטנה בסגנון של הסדרה, ואחריה השם
      const sample = svgEl("line", { class: "tl-line", x1: sx, x2: sx + 14, y1: ly, y2: ly, style: `stroke:${e.color}` });
      if (DASHES[e.k]) sample.setAttribute("stroke-dasharray", e.k === 2 ? "2 3" : "5 3");
      svg.append(sample);
      const t = svgEl("text", { class: "tl-label", x: sx + 18, y: ly + 5 });
      t.textContent = e.label;
      svg.append(t);
    });
  }

  /** טבלה: כל 10 שנים עד השנה הנוכחית, ועוד השנה הנוכחית */
  function drawTable(i) {
    const { states, year } = last;
    const { panel, tableBox } = parts[i];
    const rows = states.filter((s) => s.year <= year && ((s.year - start) % 10 === 0 || s.year === year));
    const table = document.createElement("table");
    const head = `<tr><th scope="col">שנה</th>${panel.series.map((s) => `<th scope="col">${s.tableLabel || s.label}</th>`).join("")}</tr>`;
    const body = rows.map((s) => `<tr><th scope="row">${s.year}</th>${panel.series.map((ser) => `<td>${fmt((ser.tableValue || ser.value)(s))}</td>`).join("")}</tr>`).join("");
    table.innerHTML = `<caption>${panel.title}</caption><thead>${head}</thead><tbody>${body}</tbody>`;
    tableBox.replaceChildren(table);
  }

  new ResizeObserver(() => {
    const w = Math.floor(box.clientWidth);
    if (w && w !== width) { width = w; draw(); }
  }).observe(box);

  return {
    update(data) { last = data; width = width || Math.floor(box.clientWidth); draw(); },
    setPanels,
  };
}
