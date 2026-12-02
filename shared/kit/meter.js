// =========================================================
// meter.js – מד עם מחוג
//   const meter = createMeter(host, { label: "מד חשמל", max: 100, step: 20 });
//   meter.set(42);
// max  – סוף הסקאלה.   step – המרווח בין המספרים שעל המד.
//
// אפשרויות נוספות (למד שמודד ביחידות, כמו ברומטר):
//   ticks   – רשימה של [ערך, טקסט] במקום step. הערך במונחים של max
//   format  – פונקציה שמקבלת ערך ומחזירה את הטקסט של המספר הגדול
//   unit    – טקסט מתחת למספר, במקום "מתוך max"
//   meter.setScale({ ticks, format, unit })  מחליף יחידה בלי להזיז את המחוג
//
// אם הערך גדול מסוף הסקאלה, המד כותב אזהרה בקונסול,
// כדי שבבדיקות נגלה כיול שגוי. הכיול עצמו נמצא בכל הדמיה.
// =========================================================

const CX = 120, CY = 112, R = 78;
const HALF = 9; // חצי מהעובי של הקשת

export function createMeter(host, { label, max = 100, step = 20, ticks, format, unit }) {
  const point = (v, radius) => {
    const a = Math.PI * (1 - v / max);
    return [CX + radius * Math.cos(a), CY - radius * Math.sin(a)].map((n) => n.toFixed(1));
  };
  // החלק הצהוב: מ-0 ועד v. זו צורה סגורה, כדי שיהיה לה קו מתאר מכל הצדדים
  const band = (v) => {
    const outer = R + HALF;
    const inner = R - HALF;
    return `M${point(0, outer)} A${outer} ${outer} 0 0 1 ${point(v, outer)} L${point(v, inner)} A${inner} ${inner} 0 0 0 ${point(0, inner)}Z`;
  };
  const arc = `M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}`;

  function ticksSvg(list) {
    let out = "";
    for (const [v, text] of list) {
      const [x1, y1] = point(v, R + 9);
      const [x2, y2] = point(v, R + 14);
      const [tx, ty] = point(v, R + 30);
      out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
      out += `<text x="${tx}" y="${Number(ty) + 5}">${text}</text>`;
    }
    return out;
  }
  const stepTicks = () => {
    const list = [];
    for (let v = 0; v <= max; v += step) list.push([v, v]);
    return list;
  };

  const box = document.createElement("div");
  box.className = "meter";
  box.innerHTML = `
    <p class="control-label"></p>
    <svg class="meter-svg" viewBox="-6 -4 252 126" aria-hidden="true" focusable="false">
      <path class="meter-track" d="${arc}"/>
      <path class="meter-fill"/>
      <g class="meter-ticks">${ticksSvg(ticks || stepTicks())}</g>
      <line class="meter-needle" x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY}"/>
      <circle class="meter-hub" cx="${CX}" cy="${CY}" r="7"/>
    </svg>
    <p class="meter-value"><span class="meter-num"></span><span class="meter-of"> מתוך ${max}</span></p>`;
  box.querySelector(".control-label").textContent = label;
  host.append(box);

  const fill = box.querySelector(".meter-fill");
  const needle = box.querySelector(".meter-needle");
  const num = box.querySelector(".meter-num");
  const of = box.querySelector(".meter-of");
  const tickGroup = box.querySelector(".meter-ticks");
  let shown = null;
  let toText = format || ((v) => String(Math.round(v)));

  // מד עם יחידה: היחידה בשורה נפרדת מתחת למספר, והמספר משמאל לימין
  function setUnit(text) {
    if (text === undefined) return;
    num.dir = "ltr";
    of.className = "meter-unit";
    of.textContent = text;
  }
  setUnit(unit);

  function show(v) {
    const text = toText(v);
    if (num.textContent !== text) num.textContent = text;
  }

  function set(value) {
    if (value > max + 1e-6) {
      console.warn(`מד "${label}": הערך ${value} גדול מסוף הסקאלה (${max}). צריך לבדוק את הכיול.`);
    }
    const v = Math.max(0, Math.min(max, value));
    if (v === shown) return;
    shown = v;
    const [x, y] = point(v, R - 16);
    needle.setAttribute("x2", x);
    needle.setAttribute("y2", y);
    fill.setAttribute("d", v > 0 ? band(v) : "");
    show(v);
  }

  function setScale({ ticks: list, format: f, unit: u }) {
    if (list) tickGroup.innerHTML = ticksSvg(list);
    if (f) toText = f;
    setUnit(u);
    if (shown !== null) show(shown);
  }

  set(0);
  return { set, setScale };
}
