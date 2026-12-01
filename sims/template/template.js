// =========================================================
// template.js – דוגמה: איך מחברים את הרכיבים המשותפים להדמיה
//
// אין כאן מדע! המספרים נועדו רק לבדוק את הרכיבים.
// בהדמיה חדשה מעתיקים את התיקייה, ומחליפים את הציור,
// את הפקדים ואת החישוב.
// =========================================================

import { createLoop, reducedMotion } from "../../shared/kit/loop.js";
import { createLive } from "../../shared/kit/live.js";
import { createMeter } from "../../shared/kit/meter.js";
import { createSlider } from "../../shared/kit/slider.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { createMeasurements } from "../../shared/kit/measurements.js";
import { createChart } from "../../shared/kit/chart.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";
import { setupReset } from "../../shared/kit/reset.js";

// ----- מספרים לדוגמה. הצירוף הכי חזק: 10 × 2 × 5 = 100 -----
const MAX_A = 10;
const B = { small: 1, mid: 1.5, big: 2 };
const C = { c10: 1, c50: 2.4, c100: 5 };
const TURNS_PER_SEC = 0.8; // כמה סיבובים בשנייה כשמשתנה א׳ הכי גדול

// ----- השמות שמופיעים לתלמיד -----
const B_NAMES = { small: "קטן", mid: "בינוני", big: "גדול" };
const C_NAMES = { c10: "10", c50: "50", c100: "100" };
const D_NAMES = { right: "ימינה", left: "שמאלה" };
const START = { a: 0, b: "mid", c: "c50", d: "right" };

const $ = (id) => document.getElementById(id);
const sim = $("sim");
const live = createLive(sim);

// ----- מד ופקדים -----
const meter = createMeter($("readings"), { label: "מד לדוגמה", max: 100, step: 20 });

const a = createSlider($("primary"), {
  label: "משתנה א׳", min: 0, max: MAX_A, value: START.a,
  startLabel: "הכי קטן", endLabel: "הכי גדול", onInput: changed,
});
const b = createSegmented($("choices"), {
  label: "משתנה ב׳", options: Object.entries(B_NAMES), value: START.b, onChange: changed,
});
const c = createSegmented($("choices"), {
  label: "משתנה ג׳", options: Object.entries(C_NAMES), value: START.c, onChange: changed,
});
const d = createSegmented($("choices"), {
  label: "כיוון הסיבוב", options: Object.entries(D_NAMES), value: START.d, onChange: changed,
});

const output = () => a.value * B[b.value] * C[c.value];

function changed() {
  live.say(`משתנה א׳: ${a.value}. המד: ${Math.round(output())} מתוך 100.`);
}

setupFullscreen($("full"), sim);
setupReset($("reset"), () => {
  a.set(START.a);
  b.set(START.b);
  c.set(START.c);
  d.set(START.d);
}, live);

// ----- טבלה וגרף: כל צירוף של ב׳ ו-ג׳ הוא סדרה -----
const combos = Object.keys(B).flatMap((bKey) => Object.keys(C).map((cKey) => [bKey, cKey]));
const seriesOf = (row) => combos.findIndex(([bKey, cKey]) => bKey === row.b && cKey === row.c);

const chart = createChart($("chart"), {
  x: [
    { key: "a", label: "משתנה א׳", max: MAX_A, step: 2 },
    { key: "b", label: "משתנה ב׳", categories: Object.entries(B_NAMES) },
    { key: "c", label: "משתנה ג׳", categories: Object.entries(C_NAMES) },
  ],
  y: { key: "value", label: "מד לדוגמה", max: 100, step: 20 },
  series: combos.map(([bKey, cKey]) => `ב׳ ${B_NAMES[bKey]}, ג׳ ${C_NAMES[cKey]}`),
  seriesOf,
});
const table = createMeasurements($("table"), {
  title: "שם ההדמיה",
  storageKey: "template", // שונה בכל הדמיה
  caption: "המדידות שלי",
  columns: [
    { key: "a", label: "א׳" },
    { key: "b", label: "ב׳", format: (v) => B_NAMES[v] },
    { key: "c", label: "ג׳", format: (v) => C_NAMES[v] },
    { key: "d", label: "כיוון", format: (v) => D_NAMES[v] },
    { key: "value", label: "מד", result: true },
  ],
  seriesOf,
  live,
  onChange: (rows) => {
    chart.draw(rows);
    $("record-status").textContent = rows.length ? `בטבלה: ${rows.length}` : "";
  },
});

$("record").addEventListener("click", () => {
  const row = table.add({ a: a.value, b: b.value, c: c.value, d: d.value, value: Math.round(output()) });
  $("record-status").textContent = `מדידה ${row.n} נרשמה`;
  live.say(`מדידה ${row.n} נרשמה. המד: ${row.value}.`, 0);
});

// ----- אנימציה -----
const wheel = $("wheel");
const arrow = $("arrow");
let angle = 0;
let shown = 0;

createLoop(sim, (dt) => {
  const calm = reducedMotion();
  const target = output();

  // המחוג זז בעדינות לערך החדש. בצמצום תנועה הוא קופץ ישר אליו
  shown = calm || Math.abs(target - shown) < 0.1 ? target : shown + (target - shown) * Math.min(1, dt * 8);
  meter.set(shown);

  const direction = d.value === "right" ? 1 : -1;
  if (!calm) angle = (angle + direction * (a.value / MAX_A) * TURNS_PER_SEC * 360 * dt) % 360;
  wheel.setAttribute("transform", `rotate(${angle.toFixed(1)} 320 165)`);

  arrow.style.display = calm && a.value > 0 ? "inline" : "none";
  arrow.setAttribute("transform", direction === 1 ? "" : "translate(640 0) scale(-1 1)");
});
