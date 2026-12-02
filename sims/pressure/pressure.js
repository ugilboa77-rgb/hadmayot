// =========================================================
// pressure.js – הדמיית לחץ האוויר והגובה
//
// הכיול אושר על ידי אודי ב-2.12.2026: docs/calibration-pressure.md
// לא משנים את המספרים כאן בלי אישור חדש.
// =========================================================

import { createLoop, reducedMotion } from "../../shared/kit/loop.js";
import { createLive } from "../../shared/kit/live.js";
import { createMeter } from "../../shared/kit/meter.js";
import { createVSlider } from "../../shared/kit/vslider.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";
import { setupReset } from "../../shared/kit/reset.js";
import { createMeasurements } from "../../shared/kit/measurements.js";
import { createChart } from "../../shared/kit/chart.js";
import { OBJECTS, objectByKey, volume, describe, shape, iconSvg, BAG_MAX, CREASE_BELOW } from "./objects.js";
import { createLens, lensCounts, LENS_R } from "./explain.js";

// ----- כיול: האטמוספרה הסטנדרטית (ISA), השכבה התחתונה -----
const P0 = 1013.25; // הקטופסקל בגובה פני הים
/** הלחץ בהקטופסקל, בגובה h מטרים */
export const pressureAt = (h) => P0 * (1 - 2.25577e-5 * h) ** 5.25588;

const MIN_ALT = -430;
const MAX_ALT = 11000;
const START_ALT = 0;
const KEY_STEP = 100;   // חץ במקלדת
const PAGE_STEP = 1000; // PageUp ו-PageDown
const DRAG_STEP = 100; // גרירה בעכבר ובמגע נצמדת למאות
const METER_MAX = 1100; // סוף הקשת בברומטר, בהקטופסקל, בכל היחידות

const STATIONS = [
  { key: "deadsea", name: "ים המלח", short: "ים המלח", alt: -430 },
  { key: "sea", name: "גובה פני הים", short: "פני הים", alt: 0 },
  { key: "everest", name: "פסגת האוורסט", short: "האוורסט", alt: 8849 },
  { key: "plane", name: "גובה טיסה של מטוס", short: "מטוס", alt: 11000 },
];
const PLANE_NOTE_FROM = 10700; // ההערה על הלחץ בתוך המטוס מופיעה מהגובה הזה
const START_TRAY = ["bag", "balloon", "stone"]; // החפצים על המגש בהתחלה
const TRAY_SIZE = 3;

// ----- יחידות. ticks: המספרים על הברומטר, במקום שלהם בהקטופסקל -----
const range = (to, step) => Array.from({ length: Math.round(to / step) + 1 }, (_, i) => +(i * step).toFixed(2));
const UNITS = {
  hpa: {
    button: "הקטופסקל", unit: "הקטופסקל", speech: "הקטופסקל", short: "הקטופסקל", digits: 0,
    from: (p) => p,
    ticks: range(1000, 200).map((v) => [v, v]),
  },
  atm: {
    button: "אטמוספרה", unit: "אטמוספרות", speech: "אטמוספרות", short: "אטמוספרות", digits: 2,
    from: (p) => p / P0,
    ticks: range(1, 0.2).map((v) => [v * P0, v.toFixed(1)]),
  },
  mmhg: {
    button: "מ״מ כספית", unit: "מ״מ כספית", speech: "מילימטר כספית", short: "מ״מ כספית", digits: 0,
    from: (p) => (p / P0) * 760,
    ticks: range(800, 200).map((v) => [(v / 760) * P0, v]),
  },
  pct: {
    button: "אחוזים", unit: "מהלחץ בגובה פני הים", speech: "אחוז מהלחץ בגובה פני הים", short: "%", digits: 0,
    from: (p) => (p / P0) * 100,
    ticks: range(100, 20).map((v) => [(v / 100) * P0, v]),
    suffix: "%",
  },
};
const params = new URLSearchParams(location.search);
const START_UNIT = params.get("unit") in UNITS ? params.get("unit") : "hpa";
const START_EXPLAIN = params.get("explain") === "1"; // מורה יכול לפתוח עם שכבת ההסבר
const START_LENS = "around";

// ----- מספרים לתלמיד -----
const formats = {};
const fmt = (n, digits = 0) => {
  formats[digits] ??= new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return formats[digits].format(n === 0 ? 0 : n); // בלי "0-"
};
/** הלחץ ביחידה, כטקסט: "1,013", "0.31", "78%" */
const pressureText = (p, key) => {
  const u = UNITS[key];
  return fmt(u.from(p), u.digits) + (u.suffix || "");
};
/** גובה לקורא מסך: "מינוס 430", כי סימן המינוס לא תמיד מוקרא */
const altSpeech = (h) => (h < 0 ? `מינוס ${fmt(-h)}` : fmt(h));
const altHtml = (h) => `<bdi dir="ltr">${fmt(h)}</bdi><span class="pr-unit"> מ׳</span>`;
const stationAt = (h) => STATIONS.find((s) => s.alt === h);

const $ = (id) => document.getElementById(id);
const sim = $("sim");
let unitKey = START_UNIT; // היחידה שנבחרה
const live = createLive(sim);

// ----- פקדים -----
const altitude = createVSlider($("primary"), {
  label: "גובה",
  min: MIN_ALT, max: MAX_ALT, value: START_ALT,
  small: KEY_STEP, big: PAGE_STEP,
  dragStep: DRAG_STEP, // בגרירה: מאות. המקלדת והתחנות מדויקות
  format: altHtml,
  topLabel: `<bdi dir="ltr">${fmt(MAX_ALT)}</bdi>`,
  bottomLabel: `<bdi dir="ltr">${fmt(MIN_ALT)}</bdi>`,
  valueText: (h) => `${altSpeech(h)} מטר${stationAt(h) ? `, ${stationAt(h).name}` : ""}`,
  onInput: () => changed(),
});

const stationRow = document.createElement("div");
stationRow.className = "pr-station-row";
const stationButtons = STATIONS.map((s) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn pr-station";
  b.innerHTML = `<span>${s.short}</span><small>${altHtml(s.alt)}</small>`;
  b.setAttribute("aria-label", `${s.name}, ${altSpeech(s.alt)} מטר`);
  b.addEventListener("click", () => {
    altitude.set(s.alt);
    changed();
  });
  stationRow.append(b);
  return b;
});
$("stations").append(stationRow);

const meter = createMeter($("readings"), {
  label: "לחץ האוויר",
  max: METER_MAX,
  ticks: UNITS[START_UNIT].ticks,
  format: (p) => pressureText(p, unitKey),
  unit: UNITS[START_UNIT].unit,
});
const altReadout = document.createElement("p");
altReadout.className = "pr-alt-readout";
$("readings").append(altReadout);

const unitControl = createSegmented($("choices"), { // שתי שורות של שניים (pr-units ב-CSS)
  label: "יחידות המידה",
  options: Object.entries(UNITS).map(([key, u]) => [key, u.button]),
  value: START_UNIT,
  onChange: (key) => {
    applyUnit(key);
    const u = UNITS[key];
    live.say(`היחידות: ${u.speech}. לחץ האוויר: ${speakPressure(altitude.value)}.`, 0);
  },
});
$("choices").lastElementChild.classList.add("pr-units");

// ----- שכבת ההסבר: "הצצה פנימה" ומצב הזכוכית המגדלת -----
let explainOn = START_EXPLAIN;
const explainBox = document.createElement("div");
explainBox.className = "pr-explain";
explainBox.innerHTML = `
  <button type="button" class="btn pr-toggle" id="explain" aria-pressed="false" aria-controls="lens-mode">הצצה פנימה</button>
  <div class="pr-lens-mode" id="lens-mode"></div>
  <p class="pr-lens-note" id="lens-note"></p>`;
$("choices").append(explainBox);
const explainButton = $("explain");
const lensModeBox = $("lens-mode");
const lensMode = createSegmented(lensModeBox, {
  label: "זכוכית מגדלת",
  options: [["around", "האוויר סביבכם"], ["bag", "דופן השקית"]],
  value: START_LENS,
  onChange: (m) => {
    lens.setMode(m);
    updateExplain();
    live.say(`זכוכית מגדלת: ${m === "bag" ? "דופן השקית" : "האוויר סביבכם"}. ${lensText(altitude.value)}`, 0);
  },
});
explainButton.addEventListener("click", () => {
  explainOn = !explainOn;
  updateExplain();
  live.say(explainOn
    ? `ההצצה פנימה מוצגת: עמוד האוויר מעל הקפסולה, וזכוכית מגדלת. ${airText(altitude.value)} ${lensText(altitude.value)}`
    : "ההצצה פנימה הוסתרה.", 0);
});

const speakPressure = (h) => `${pressureText(pressureAt(h), unitKey).replace("%", "")} ${UNITS[unitKey].speech}`;

// =========================================================
// המגש: 3 חפצים, "סגירה כאן" ו"בלון חדש"
// =========================================================
let tray = [...START_TRAY]; // לפי המקום על המגש, מימין לשמאל. null = מקום פנוי
let sealAlt = START_ALT;     // הגובה שבו החפצים הסגורים נסגרו
let balloonAlt = START_ALT;  // הגובה שבו הבלון נופח (משתנה גם ב"בלון חדש")
let balloonBurst = false;

const objectsBox = $("objects");
objectsBox.innerHTML = `
  <p class="prediction">לפני שעולים, כתבו במסמך שלכם: אילו חפצים ישתנו, ואיך?</p>
  <fieldset class="control">
    <legend class="control-label">החפצים על המגש <span class="pr-legend-note">(עד ${TRAY_SIZE})</span></legend>
    <div class="pr-object-grid"></div>
  </fieldset>
  <p class="pr-tray-note" id="tray-note"></p>
  <div class="pr-seal-row">
    <button type="button" class="btn" id="seal">סגירה כאן</button>
    <button type="button" class="btn" id="new-balloon" hidden>בלון חדש</button>
    <p class="pr-sealed" id="sealed"></p>
  </div>`;
const grid = objectsBox.querySelector(".pr-object-grid");
const objectInputs = OBJECTS.map((o) => {
  const label = document.createElement("label");
  label.className = "pr-object";
  label.innerHTML = `<input type="checkbox" value="${o.key}"><span>${iconSvg(o.key)}<span>${o.name}</span></span>`;
  const input = label.querySelector("input");
  input.addEventListener("change", () => toggleObject(o.key, input));
  grid.append(label);
  return input;
});
const trayNote = $("tray-note");
const sealButton = $("seal");
const newBalloon = $("new-balloon");

function toggleObject(key, input) {
  if (input.checked) {
    const free = tray.indexOf(null);
    if (free < 0) {
      input.checked = false;
      trayNote.textContent = `על המגש יש מקום ל-${TRAY_SIZE} חפצים. כדי להוסיף חפץ, הורידו קודם חפץ אחר.`;
      live.say(trayNote.textContent, 0);
      return;
    }
    tray[free] = key;
  } else {
    tray[tray.indexOf(key)] = null;
  }
  trayNote.textContent = "";
  drawTray();
  live.say(`${objectByKey[key].name} ${input.checked ? "על המגש" : "ירד מהמגש"}.`, 0);
}

sealButton.addEventListener("click", () => {
  sealAlt = altitude.value;
  if (!balloonBurst) balloonAlt = sealAlt;
  updateTrayUi();
  shownAlt = null;
  live.say(`החפצים הסגורים נסגרו בגובה ${altSpeech(sealAlt)} מטר.`, 0);
});
newBalloon.addEventListener("click", () => {
  balloonBurst = false;
  balloonAlt = altitude.value;
  updateTrayUi();
  shownAlt = null;
  sealButton.focus(); // הכפתור "בלון חדש" נעלם, ולכן המיקוד עובר לכפתור שלידו
  live.say(`בלון חדש נופח בגובה ${altSpeech(balloonAlt)} מטר.`, 0);
});

/** r של חפץ: הלחץ שבו נסגר ÷ הלחץ בחוץ */
const ratioOf = (key, p) => (key === "balloon" ? pressureAt(balloonAlt) : pressureAt(sealAlt)) / p;
/** הנפח של חפץ על המגש, בגובה h. הבלון שהתפוצץ נשאר מפוצץ */
function volumeAt(key, h) {
  if (key === "balloon" && balloonBurst) return null;
  return volume(key, ratioOf(key, pressureAt(h)));
}

function trayText(h) {
  const items = tray.filter(Boolean);
  if (!items.length) return "המגש ריק.";
  return "על המגש: " + items.map((k) => `${objectByKey[k].name}: ${describe(k, volumeAt(k, h))}`).join(". ") + ".";
}

function updateTrayUi() {
  objectInputs.forEach((input) => { input.checked = tray.includes(input.value); });
  newBalloon.hidden = !(balloonBurst && tray.includes("balloon"));
  const balloonLine = tray.includes("balloon") && balloonAlt !== sealAlt && !balloonBurst
    ? ` הבלון נופח בגובה: <strong>${altHtml(balloonAlt)}</strong>` : "";
  $("sealed").innerHTML = `נסגרו בגובה: <strong>${altHtml(sealAlt)}</strong>.${balloonLine}`;
}

function changed() {
  const h = altitude.value;
  stationButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(STATIONS[i].alt === h)));
  const s = stationAt(h);
  // אם הבלון יתפוצץ בדרך לגובה החדש, trayText כבר אומר את זה
  const extra = explainOn ? ` ${airText(h)} ${lensText(h)}` : "";
  live.say(`גובה ${altSpeech(h)} מטר${s ? `, ${s.name}` : ""}. לחץ האוויר: ${speakPressure(h)}. ${trayText(h)}${extra}`);
}

setupFullscreen($("full"), sim);
setupReset($("reset"), () => {
  altitude.set(START_ALT);
  // הקפסולה עוברת מיד לגובה ההתחלה. אחרת, בירידה באנימציה, בלון חדש היה מתפוצץ בדרך
  current = START_ALT;
  shownAlt = null;
  unitControl.set(START_UNIT);
  applyUnit(START_UNIT);
  stationButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(STATIONS[i].alt === START_ALT)));
  tray = [...START_TRAY];
  sealAlt = balloonAlt = START_ALT;
  balloonBurst = false;
  trayNote.textContent = "";
  drawTray();
  explainOn = START_EXPLAIN;
  lensMode.set(START_LENS);
  lens.setMode(START_LENS);
  updateExplain();
}, live);

// =========================================================
// טבלת המדידות והגרף. הלחץ נשמר בהקטופסקל, ומוצג ביחידה שנבחרה
// =========================================================
const CHART_MIN_ALT = -1000;  // הציר האנכי של הגרף: גובה, מ-1,000- ועד 12,000 מ׳
const CHART_MAX_ALT = 12000;
const CHART_ALT_STEP = 2000;
const finite = (f) => (v) => (Number.isFinite(v) ? f(v) : undefined); // שמירה פגומה לא נטענת
// התו הבלתי נראה שומר על סימן המינוס משמאל למספר בתוך טקסט מימין לשמאל, גם בהעתקה
const altCell = (h) => (h < 0 ? "\u200E" : "") + fmt(h);

const pressureAxis = () => {
  const u = UNITS[unitKey];
  return { key: "p", label: `לחץ האוויר (${u.short})`, min: 0, max: METER_MAX, ticks: u.ticks, format: (p) => pressureText(p, unitKey) };
};
const chart = createChart($("chart"), {
  x: pressureAxis(),
  y: { key: "alt", label: "גובה (מ׳)", min: CHART_MIN_ALT, max: CHART_MAX_ALT, step: CHART_ALT_STEP, format: altCell },
  series: ["מדידה"],
  seriesOf: () => 0,
});

const pressureColumn = { key: "p", label: "", result: true, format: finite((p) => pressureText(p, unitKey)) };
const setPressureLabel = () => { pressureColumn.label = `לחץ (${UNITS[unitKey].short})`; };
setPressureLabel();
const table = createMeasurements($("table"), {
  title: "לחץ האוויר והגובה",
  storageKey: "pressure", // שונה בכל הדמיה
  caption: "המדידות שלי",
  columns: [
    { key: "place", label: "מקום", format: (k) => (k === "none" ? "—" : STATIONS.find((s) => s.key === k)?.name) },
    { key: "alt", label: "גובה (מ׳)", format: finite(altCell) },
    pressureColumn,
  ],
  seriesOf: () => 0,
  live,
  onChange: (rows) => {
    chart.draw(rows);
    $("record-status").textContent = rows.length ? `בטבלה: ${rows.length}` : "";
  },
});

$("record").addEventListener("click", () => {
  const h = altitude.value; // הגובה שמוצג לתלמיד. הלחץ מחושב ממנו
  const row = table.add({ place: stationAt(h)?.key ?? "none", alt: h, p: pressureAt(h) });
  $("record-status").textContent = `מדידה ${row.n} נרשמה`;
  live.say(`מדידה ${row.n} נרשמה. גובה ${altSpeech(h)} מטר, לחץ האוויר ${speakPressure(h)}.`, 0);
});

// עקומת המודל: כבויה בהתחלה, כדי שהתלמידים יגלו את הצורה מהנקודות שלהם
const MODEL_CURVE = [];
for (let h = MIN_ALT; h < MAX_ALT; h += 100) MODEL_CURVE.push([pressureAt(h), h]);
MODEL_CURVE.push([pressureAt(MAX_ALT), MAX_ALT]);
const curveButton = document.createElement("button");
curveButton.type = "button";
curveButton.className = "btn pr-curve-toggle";
curveButton.textContent = "הצגת עקומת המודל";
curveButton.setAttribute("aria-pressed", "false");
curveButton.addEventListener("click", () => {
  const on = curveButton.getAttribute("aria-pressed") !== "true";
  curveButton.setAttribute("aria-pressed", String(on));
  chart.setCurve(on ? MODEL_CURVE : null);
  live.say(on ? "עקומת המודל מוצגת בגרף." : "עקומת המודל הוסתרה.", 0);
});
$("chart").append(curveButton);

/** יחידה חדשה: הברומטר, הטבלה, הגרף וההעתקה */
function applyUnit(key) {
  unitKey = key;
  const u = UNITS[key];
  meter.setScale({ ticks: u.ticks, unit: u.unit });
  setPressureLabel();
  table.refresh();
  chart.setAxes({ x: pressureAxis() });
}

// =========================================================
// הנוף. כל מקום מצויר בגובה האמיתי שלו: y = -גובה × K
// =========================================================
const W = 640;
const K = 0.07; // פיקסלים למטר בציור. בערך 7,000 מ׳ נראים בבת אחת
const y = (h) => +(-h * K).toFixed(1);
const SVG = "http://www.w3.org/2000/svg";
const scene = $("scene");
const world = $("world");
const capsule = $("capsule");
const CAPSULE_X = 465; // מרכז הקפסולה. מתחתיה ים המלח
let needle;           // המחוג של הברומטר הקטן בקפסולה
let current = START_ALT; // הגובה של הקפסולה בציור, בזמן תנועה
let shownAlt = null;     // הגובה שצויר בפעם האחרונה
let airColumn;           // עמוד האוויר
const COL_TOP = 20000;   // ראש עמוד האוויר בציור. מעל 11,000 מ׳ האוויר ממשיך להתדלדל
/** כמה אוויר יש בגובה h, יחסית לגובה פני הים. מעל 11 ק״מ: ירידה הדרגתית, רק בשביל הציור */
const airShare = (h) => h <= MAX_ALT ? pressureAt(h) / P0 : (pressureAt(MAX_ALT) / P0) * Math.exp(-(h - MAX_ALT) / 6340);

/** מסלול מנקודות [x, גובה] */
const path = (pts, close = true) => "M" + pts.map(([x, h]) => `${x} ${y(h)}`).join("L") + (close ? "Z" : "");
const add = (parent, tag, attrs) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent.append(el);
  return el;
};

function buildWorld() {
  // השמיים: מתכהים ככל שעולים
  const sky = $("sky");
  sky.setAttribute("y1", y(0));
  sky.setAttribute("y2", y(14000));
  [[0, "#D9EEF9"], [3000, "#B4DBF2"], [6000, "#86BEE6"], [9000, "#4F8DCD"], [11000, "#2F63AC"], [14000, "#1A3F80"]]
    .forEach(([h, c]) => add(sky, "stop", { offset: h / 14000, "stop-color": c }));
  add(world, "rect", { x: 0, y: y(COL_TOP), width: W, height: y(-6000) - y(COL_TOP), fill: "url(#sky)" });

  // הרים רחוקים: שכבה בהירה מאחור
  add(world, "path", { class: "sc-far", d: path([[0, -200], [0, 2500], [50, 4300], [110, 3200], [170, 5600], [260, 4000], [330, 6400], [420, 3600], [500, 5200], [580, 3000], [640, 4600], [640, -200]]) });

  // עננים, בגובה 1–4 ק״מ
  for (const [cx, h, s] of [[300, 2000, 1], [90, 3100, 0.8], [540, 4300, 0.9], [430, 1200, 0.7]]) {
    const g = add(world, "g", { class: "sc-cloud", transform: `translate(${cx} ${y(h)}) scale(${s})` });
    add(g, "path", { d: "M-60 0h120a22 22 0 0 0-30-26a30 30 0 0 0-52-8a22 22 0 0 0-38 34z" });
  }

  // הקרקע בחתך: מתחת לכל הנוף
  add(world, "rect", { class: "sc-earth", x: 0, y: y(0), width: W, height: y(-6000) - y(0) });
  add(world, "rect", { class: "sc-earth-deep", x: 0, y: y(-2200), width: W, height: y(-6000) - y(-2200) });
  for (const h of [-1200, -1700, -2800, -3600]) add(world, "path", { class: "sc-layer", d: `M0 ${y(h)}H${W}` });

  // הים התיכון והחוף, בגובה 0
  add(world, "path", { class: "sc-sea", d: path([[0, 0], [86, 0], [92, -300], [70, -900], [0, -900]]) });
  add(world, "path", { class: "sc-sand", d: path([[80, 0], [118, 220], [126, 120], [104, -260], [90, -300]]) });
  add(world, "path", { class: "sc-wave", d: `M10 ${y(0) + 10}q8-6 16 0t16 0M44 ${y(0) + 22}q8-6 16 0t16 0`, });

  // ההר הגבוה. הפסגה בגובה האוורסט
  const mountain = [[96, -300], [108, 250], [122, 900], [134, 1700], [148, 2500], [160, 2900], [174, 4100], [186, 4500], [200, 5900], [214, 7100], [226, 8200], [236, 8849],
    [248, 8300], [258, 7600], [270, 7000], [284, 6300], [298, 5300], [312, 4400], [326, 3300], [338, 2200], [348, 1200], [356, 400], [364, -430], [380, -700], [380, -1300], [96, -1300]]; // החלק שמתחת לקרקע מכוסה בהמשך
  add(world, "path", { class: "sc-rock", d: path(mountain) });
  add(world, "path", { class: "sc-rock-shade", d: path([...mountain.slice(11, 23), [310, -430], [276, 2600], [250, 6400]]) });
  // מתחת להר יש קרקע. הצלע הימנית יורדת לשקע של ים המלח
  add(world, "path", { class: "sc-earth", d: path([[92, -300], [100, 0], [352, 0], [364, -430], [380, -760], [380, -2200], [92, -2200]]) });
  add(world, "path", { class: "sc-earth-deep", d: path([[92, -2200], [380, -2200], [380, -6000], [92, -6000]]) });
  for (const h of [-1200, -1700]) add(world, "path", { class: "sc-layer", d: `M100 ${y(h)}H380` });
  // שלג מעל 6,000 מ׳, עם קצה משונן
  $("snow-clip").setAttribute("d", path([[0, 20000], [W, 20000], [W, 6300], [290, 6000], [275, 6500], [260, 6100], [245, 6600], [230, 6150], [215, 6700], [200, 6200], [0, 6200]]));
  add(world, "path", { class: "sc-snow", d: path(mountain), "clip-path": "url(#snow-line)" });

  // ים המלח בשקע, מתחת לגובה פני הים. מעל המים יש אוויר, לא קרקע
  add(world, "path", { fill: "url(#sky)", d: path([[352, 0], [364, -430], [604, -430], [627, 0]]) });
  add(world, "path", { class: "sc-earth", d: path([[362, -430], [380, -760], [575, -780], [604, -430], [640, 250], [640, -1300], [362, -1300]]) });
  add(world, "path", { class: "sc-deadsea", d: path([[362, -430], [604, -430], [590, -700], [575, -740], [385, -720], [370, -600]]) });
  add(world, "path", { class: "sc-salt", d: `M362 ${y(-430)}h14v5h-14zM592 ${y(-430)}h12v5h-12z` });
  add(world, "path", { class: "sc-wave", d: `M400 ${y(-430) + 14}q8-6 16 0t16 0M520 ${y(-430) + 22}q8-6 16 0t16 0` });

  // מטוס בגובה טיסה, משמאל לקפסולה
  const plane = add(world, "g", { transform: `translate(205 ${y(11000)})` });
  add(plane, "path", { class: "sc-trail", d: "M64 -2H170M64 8H150" });
  add(plane, "path", { class: "sc-plane-tail", d: "M38 -6L56 -30H66L60 -4Z" });
  add(plane, "path", { class: "sc-plane-body", d: "M-58 4Q-60 -8 -40 -10H50Q66 -10 66 0Q66 10 50 10H-40Q-56 10 -58 4Z" });
  add(plane, "path", { class: "sc-plane-tail", d: "M-6 2L22 2L4 26H-10Z" });
  for (let i = 0; i < 6; i++) add(plane, "rect", { class: "sc-plane-window", x: -30 + i * 12, y: -5, width: 6, height: 5, rx: 2 });

  // עמוד האוויר מעל הקפסולה (שכבת ההסבר). הוא שקוף יותר למעלה, כי שם האוויר דליל
  const col = $("air-col");
  col.setAttribute("y1", y(MIN_ALT));
  col.setAttribute("y2", y(COL_TOP));
  for (let h = MIN_ALT; h <= COL_TOP; h += 500) {
    const o = (0.8 * airShare(h)) / airShare(MIN_ALT);
    add(col, "stop", { offset: ((h - MIN_ALT) / (COL_TOP - MIN_ALT)).toFixed(4), "stop-color": "#FFFFFF", "stop-opacity": o.toFixed(3) });
  }
  airColumn = add(world, "rect", { class: "sc-air-col", y: y(COL_TOP) });

  // סרגל גובה בצד, כל 1,000 מ׳. מעל הגובה המרבי הקווים דהויים ובלי מספרים
  for (let h = 0; h <= 14000; h += 500) {
    const major = h % 1000 === 0;
    const above = h > MAX_ALT;
    add(world, "path", { class: `${major ? "sc-tick" : "sc-tick-minor"}${above ? " is-faded" : ""}`, d: `M0 ${y(h)}H${major ? 14 : 8}` });
    if (major && !above) add(world, "text", { class: "sc-label", x: 18, y: y(h) + 7 }).textContent = fmt(h);
  }
}

function buildCapsule() {
  // הנקודה 0,0 היא רצפת הקפסולה. זה הגובה שמוצג
  add(capsule, "path", { class: "sc-level", d: `M${-CAPSULE_X + 16} 0H-112` });
  add(capsule, "path", { class: "sc-marker", d: `M${-CAPSULE_X} -9L${-CAPSULE_X + 14} 0L${-CAPSULE_X} 9Z` });
  body = add(capsule, "g", {});
  add(body, "rect", { class: "cap-metal", x: -40, y: -214, width: 80, height: 18, rx: 6 });
  add(body, "path", { class: "cap-metal", d: "M-108 -70L-126 -24L-108 -28ZM108 -70L126 -24L108 -28Z" });
  add(body, "rect", { class: "cap-glass", x: -110, y: -202, width: 220, height: 202, rx: 44 });
  add(body, "path", { class: "cap-shine", d: "M-86 -132Q-84 -172 -50 -180" });
  // ברומטר קטן למעלה: אותו מחוג כמו בברומטר הגדול
  add(body, "circle", { class: "cap-dial", cx: 0, cy: -164, r: 23 });
  add(body, "path", { class: "cap-dial-arc", d: "M-15 -160A15 15 0 0 1 15 -160" });
  needle = add(body, "line", { class: "cap-needle", x1: 0, y1: -160, x2: -15, y2: -160 });
  add(body, "circle", { class: "cap-metal", cx: 0, cy: -160, r: 3.5 });
  // המגש והחפצים
  add(body, "rect", { class: "cap-tray", x: -100, y: TRAY_TOP, width: 200, height: 12, rx: 3 });
  add(body, "path", { class: "cap-metal", d: "M-110 -24H110V-10Q110 0 100 0H-100Q-110 0 -110 -10Z" });
  slots = SLOT_X.map((x) => add(body, "g", { transform: `translate(${x} ${TRAY_TOP})` }));
}

// ----- החפצים על המגש -----
const TRAY_TOP = -36;          // החפצים עומדים כאן
const SLOT_X = [64, 0, -64];    // מימין לשמאל, כמו הסדר ברשימה
const OBJ_SCALE = 1.15;         // הגודל של החפצים בציור, כשהנפח לא השתנה
let body;                       // הקפסולה עצמה, בלי הקו שמסמן את הגובה
let slots = [];
let drawn = [];                 // מה מצויר בכל מקום, כדי לא לבנות מחדש בכל פריים

function drawTray() {
  tray.forEach((key, i) => {
    if (drawn[i] === key) return;
    drawn[i] = key;
    slots[i].innerHTML = key ? `<g transform="scale(${OBJ_SCALE})"><g class="ob ob-${key}">${shape(key)}</g></g>` : "";
  });
  updateTrayUi();
  shownAlt = null; // לצייר מחדש
}

/** מעדכן את הגודל של כל חפץ לגובה h */
function sizeTray(h) {
  const p = pressureAt(h);
  tray.forEach((key, i) => {
    if (!key) return;
    const g = slots[i].querySelector(".ob");
    if (key === "balloon" && !balloonBurst && volume(key, ratioOf(key, p)) === null) {
      balloonBurst = true; // התפוצץ. נשאר כך עד "בלון חדש"
      updateTrayUi();
    }
    const v = volumeAt(key, h);
    g.classList.toggle("is-burst", v === null);
    g.classList.toggle("is-crushed", v !== null && v < CREASE_BELOW && (key === "bag" || key === "bottle"));
    g.classList.toggle("is-taut", key === "bag" && v >= BAG_MAX - 1e-9);
    if (v === null) { g.removeAttribute("transform"); return; }
    if (key === "bottle") {
      // הבקבוק מתמעך לרוחב. הפקק נשאר באותו גודל
      g.querySelector(".ob-squash").setAttribute("transform", `scale(${v.toFixed(3)} 1)`);
    } else {
      g.setAttribute("transform", `scale(${Math.sqrt(v).toFixed(3)})`);
    }
  });
}

buildWorld();
buildCapsule();
drawTray();

// ----- גודל הציור: במסך צר הנוף גבוה יותר, כדי שיראו יותר שמיים -----
let H = 512;
let capsuleScale = 1;
// מקום הזכוכית המגדלת: בפינה השמאלית התחתונה, מימין לסרגל הגובה.
// במסך צר היא גדולה יותר, ונמצאת מתחת לרצפה של הקפסולה, כדי לא להסתיר את הסרגל
let lensX = 178, lensScale = 1;
let floorY = 333;
function fitScene() {
  const svg = scene;
  const box = $("stage");
  const filling = getComputedStyle(svg).position === "absolute"; // מסך מלא גדול
  const ratio = filling ? box.clientHeight / Math.max(1, box.clientWidth) : box.clientWidth < 480 ? 1.2 : box.clientWidth < 700 ? 0.85 : 0.75;
  const h = Math.round(Math.max(420, Math.min(900, W * ratio)));
  if (h !== H) {
    H = h;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  }
  floorY = Math.round(H * 0.66);
  // במסך צר הקפסולה והחפצים גדולים יותר. 1.4 הוא המקסימום: מעליו הכנפיים של הקפסולה נחתכות בשוליים
  capsuleScale = box.clientWidth < 480 ? 1.4 : 1;
  [lensX, lensScale] = box.clientWidth < 480 ? [250, 1.15] : [178, 1];
  shownAlt = null; // לצייר מחדש
}
new ResizeObserver(fitScene).observe($("stage"));
fitScene();

// =========================================================
// שכבת ההסבר: עמוד האוויר והזכוכית המגדלת
// =========================================================
const lensGroup = $("lens");
const lensLink = $("lens-link");
const lens = createLens(lensGroup, "pr-lens");
lens.setMode(START_LENS);
const airLabel = $("air-label");
const lensNote = $("lens-note");

const airPct = (h) => fmt((pressureAt(h) / P0) * 100);
const airText = (h) => `מעליכם יש ${airPct(h)} אחוז מכמות האוויר שמעל פני הים.`;
function lensState(h) {
  const p = pressureAt(h);
  return { outside: p / P0, sealed: pressureAt(sealAlt) / P0, bagV: volume("bag", pressureAt(sealAlt) / p) };
}
const NO_BAG = ["שימו שקית", "חטיף על המגש", "כדי להציץ", "לתוכה"];
/** בדופן השקית, כשאין שקית על המגש, בזכוכית המגדלת מופיעה הודעה */
const bagMissing = () => lens.mode === "bag" && !tray.includes("bag");
const TAUT_TEXT = "השקית מתוחה עד הסוף. החומר שלה מחזיק את הדופן, למרות שמבפנים יש יותר פגיעות.";
/** השקית בזכוכית המגדלת מתוחה עד הסוף */
const bagTaut = (h) => lens.mode === "bag" && !bagMissing() && lensState(h).bagV >= BAG_MAX - 1e-9;
function lensText(h) {
  if (bagMissing()) return `בזכוכית המגדלת: ${NO_BAG.join(" ")}.`;
  const n = lensCounts(lens.mode, lensState(h));
  return lens.mode === "bag"
    ? `בזכוכית המגדלת: ${n.in} חלקיקי אוויר בתוך השקית, ו-${n.out} בחוץ.${bagTaut(h) ? ` ${TAUT_TEXT}` : ""}`
    : `בזכוכית המגדלת: ${n.out} חלקיקי אוויר.`;
}

function updateExplain() {
  explainButton.setAttribute("aria-pressed", String(explainOn));
  lensModeBox.hidden = !explainOn;
  airLabel.hidden = !explainOn;
  lensGroup.toggleAttribute("hidden", !explainOn); // ב-SVG אין ‎.hidden, ולכן משתמשים במאפיין
  lensLink.toggleAttribute("hidden", !explainOn);
  airColumn.style.display = explainOn ? "" : "none";
  lensNote.hidden = !(explainOn && lens.mode === "bag") || bagMissing();
  lensNote.innerHTML = `השקית בזכוכית המגדלת נסגרה בגובה <strong>${altHtml(sealAlt)}</strong>.`;
  shownAlt = null; // לצייר מחדש
}

/** הקו מהזכוכית המגדלת אל המקום שהיא מגדילה */
function drawLensLink(lensY) {
  const s = capsuleScale;
  let mx, my, mr;
  if (lens.mode === "bag") {
    const i = tray.indexOf("bag");
    if (i < 0) { lensLink.innerHTML = ""; return; }
    mx = CAPSULE_X + SLOT_X[i] * s; my = floorY + (TRAY_TOP - 36) * s; mr = 30 * s;
  } else {
    mx = CAPSULE_X - 98 * s; my = floorY - 230 * s; mr = 14 * s; // ליד הקפסולה, בצד של הזכוכית המגדלת
  }
  const dx = mx - lensX, dy = my - lensY, d = Math.hypot(dx, dy);
  const [ux, uy] = [dx / d, dy / d];
  const r = LENS_R * lensScale + 4;
  const x1 = lensX + ux * r, y1 = lensY + uy * r;
  const x2 = mx - ux * mr, y2 = my - uy * mr;
  lensLink.innerHTML = `<path class="lens-link-line" d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`
    + `<circle class="lens-link-mark" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${mr.toFixed(1)}"/>`;
}

function drawExplain(h) {
  const s = capsuleScale;
  airColumn.setAttribute("x", (CAPSULE_X - 60 * s).toFixed(1));
  airColumn.setAttribute("width", (120 * s).toFixed(1));
  airColumn.setAttribute("height", Math.max(0, y(current) - 214 * s - y(COL_TOP)).toFixed(1));
  airLabel.innerHTML = `מעליכם יש <strong><bdi dir="ltr">${airPct(h)}%</bdi></strong> מכמות האוויר שמעל פני הים`;
  const lensY = H - LENS_R * lensScale - (lensScale > 1 ? 6 : 24);
  lensGroup.setAttribute("transform", `translate(${lensX} ${lensY}) scale(${lensScale})`);
  drawLensLink(lensY);
  lens.setMessage(bagMissing() ? NO_BAG : null);
  lens.update(lensState(h));
  lensNote.hidden = !(explainOn && lens.mode === "bag") || bagMissing();
  lensNote.innerHTML = `השקית בזכוכית המגדלת נסגרה בגובה <strong>${altHtml(sealAlt)}</strong>.`
    + (bagTaut(h) ? `<span class="pr-taut">${TAUT_TEXT}</span>` : "");
}
updateExplain();

// =========================================================
// תנועה: הקפסולה עולה ויורדת, והמצלמה עוקבת אחריה
// =========================================================
const note = $("note");

createLoop(sim, (dt) => {
  const target = altitude.value;
  if (reducedMotion() || current === target) {
    current = target;
  } else {
    // מהיר במרחק גדול, ומאט לקראת הסוף. קפיצה מים המלח למטוס לוקחת כשנייה וחצי
    const diff = target - current;
    const move = Math.sign(diff) * Math.max(Math.abs(diff) * Math.min(1, dt * 4), 1500 * dt);
    current = Math.abs(move) >= Math.abs(diff) ? target : current + move;
  }

  // החלקיקים בזכוכית המגדלת זזים כל הזמן, חוץ מבצמצום תנועה
  if (explainOn && !reducedMotion()) lens.step(dt);

  const h = Math.round(current); // הגובה שמוצג. הלחץ מחושב ממנו
  if (h === shownAlt) return;
  shownAlt = h;
  const p = pressureAt(h);

  world.setAttribute("transform", `translate(0 ${(floorY + current * K).toFixed(1)})`);
  capsule.setAttribute("transform", `translate(${CAPSULE_X} ${floorY})`);
  body.setAttribute("transform", `scale(${capsuleScale})`);
  const a = Math.PI * (1 - Math.min(p, METER_MAX) / METER_MAX);
  needle.setAttribute("x2", (15 * Math.cos(a)).toFixed(1));
  needle.setAttribute("y2", (-160 - 15 * Math.sin(a)).toFixed(1));
  sizeTray(h);

  meter.set(p);
  altReadout.innerHTML = `בגובה <strong>${altHtml(h)}</strong>`;
  note.hidden = h < PLANE_NOTE_FROM;
  if (explainOn) drawExplain(h);
});

changed(); // בסוף, אחרי שכל החלקים מוכנים
