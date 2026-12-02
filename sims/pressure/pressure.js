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

// ----- כיול: האטמוספרה הסטנדרטית (ISA), השכבה התחתונה -----
const P0 = 1013.25; // הקטופסקל בגובה פני הים
/** הלחץ בהקטופסקל, בגובה h מטרים */
export const pressureAt = (h) => P0 * (1 - 2.25577e-5 * h) ** 5.25588;

const MIN_ALT = -430;
const MAX_ALT = 11000;
const START_ALT = 0;
const KEY_STEP = 100;   // חץ במקלדת
const PAGE_STEP = 1000; // PageUp ו-PageDown
const METER_MAX = 1100; // סוף הקשת בברומטר, בהקטופסקל, בכל היחידות

const STATIONS = [
  { key: "deadsea", name: "ים המלח", short: "ים המלח", alt: -430 },
  { key: "sea", name: "גובה פני הים", short: "פני הים", alt: 0 },
  { key: "everest", name: "פסגת האוורסט", short: "האוורסט", alt: 8849 },
  { key: "plane", name: "גובה טיסה של מטוס", short: "מטוס", alt: 11000 },
];
const PLANE_NOTE_FROM = 10700; // ההערה על הלחץ בתוך המטוס מופיעה מהגובה הזה

// ----- יחידות. ticks: המספרים על הברומטר, במקום שלהם בהקטופסקל -----
const range = (to, step) => Array.from({ length: Math.round(to / step) + 1 }, (_, i) => +(i * step).toFixed(2));
const UNITS = {
  hpa: {
    button: "הקטו­פסקל", unit: "הקטופסקל", speech: "הקטופסקל", digits: 0,
    from: (p) => p,
    ticks: range(1000, 200).map((v) => [v, v]),
  },
  atm: {
    button: "אטמוספרה", unit: "אטמוספרות", speech: "אטמוספרות", digits: 2,
    from: (p) => p / P0,
    ticks: range(1, 0.2).map((v) => [v * P0, v.toFixed(1)]),
  },
  mmhg: {
    button: "מ״מ כספית", unit: "מ״מ כספית", speech: "מילימטר כספית", digits: 0,
    from: (p) => (p / P0) * 760,
    ticks: range(800, 200).map((v) => [(v / 760) * P0, v]),
  },
  pct: {
    button: "אחוזים", unit: "מהלחץ בגובה פני הים", speech: "אחוז מהלחץ בגובה פני הים", digits: 0,
    from: (p) => (p / P0) * 100,
    ticks: range(100, 20).map((v) => [(v / 100) * P0, v]),
    suffix: "%",
  },
};
const params = new URLSearchParams(location.search);
const START_UNIT = params.get("unit") in UNITS ? params.get("unit") : "hpa";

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

const unitControl = createSegmented($("choices"), {
  label: "יחידות המידה",
  options: Object.entries(UNITS).map(([key, u]) => [key, u.button]),
  value: START_UNIT,
  onChange: (key) => {
    unitKey = key;
    const u = UNITS[key];
    meter.setScale({ ticks: u.ticks, unit: u.unit });
    live.say(`היחידות: ${u.speech}. לחץ האוויר: ${speakPressure(altitude.value)}.`, 0);
  },
});

const speakPressure = (h) => `${pressureText(pressureAt(h), unitKey).replace("%", "")} ${UNITS[unitKey].speech}`;

function changed() {
  const h = altitude.value;
  stationButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(STATIONS[i].alt === h)));
  const s = stationAt(h);
  live.say(`גובה ${altSpeech(h)} מטר${s ? `, ${s.name}` : ""}. לחץ האוויר: ${speakPressure(h)}.`);
}
changed();

setupFullscreen($("full"), sim);
setupReset($("reset"), () => {
  altitude.set(START_ALT);
  unitControl.set(START_UNIT);
  unitKey = START_UNIT;
  const u = UNITS[START_UNIT];
  meter.setScale({ ticks: u.ticks, unit: u.unit });
  stationButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(STATIONS[i].alt === START_ALT)));
}, live);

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
  add(world, "rect", { x: 0, y: y(17000), width: W, height: y(-6000) - y(17000), fill: "url(#sky)" });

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

  // סרגל גובה בצד, כל 1,000 מ׳
  for (let h = 0; h <= 14000; h += 500) {
    const major = h % 1000 === 0;
    add(world, "path", { class: major ? "sc-tick" : "sc-tick-minor", d: `M0 ${y(h)}H${major ? 14 : 8}` });
    if (major) add(world, "text", { class: "sc-label", x: 18, y: y(h) + 7 }).textContent = fmt(h);
  }
}

function buildCapsule() {
  // הנקודה 0,0 היא רצפת הקפסולה. זה הגובה שמוצג
  add(capsule, "path", { class: "sc-level", d: `M${-CAPSULE_X + 16} 0H-112` });
  add(capsule, "path", { class: "sc-marker", d: `M${-CAPSULE_X} -9L${-CAPSULE_X + 14} 0L${-CAPSULE_X} 9Z` });
  add(capsule, "rect", { class: "cap-metal", x: -40, y: -186, width: 80, height: 18, rx: 6 });
  add(capsule, "path", { class: "cap-metal", d: "M0 -186V-204", stroke: "#33475E", "stroke-width": 4 });
  add(capsule, "circle", { class: "cap-metal", cx: 0, cy: -206, r: 6 });
  add(capsule, "path", { class: "cap-metal", d: "M-108 -60L-126 -20L-108 -24ZM108 -60L126 -20L108 -24Z" });
  add(capsule, "rect", { class: "cap-glass", x: -110, y: -174, width: 220, height: 174, rx: 44 });
  add(capsule, "path", { class: "cap-shine", d: "M-84 -112Q-82 -146 -52 -152" });
  add(capsule, "rect", { class: "cap-tray", x: -92, y: -36, width: 184, height: 12, rx: 3 });
  add(capsule, "path", { class: "cap-metal", d: "M-110 -24H110V-10Q110 0 100 0H-100Q-110 0 -110 -10Z" });
  // ברומטר קטן בתוך הקפסולה: אותו מחוג כמו בברומטר הגדול
  add(capsule, "circle", { class: "cap-dial", cx: 66, cy: -122, r: 26 });
  add(capsule, "path", { class: "cap-dial-arc", d: "M48 -118A18 18 0 0 1 84 -118" });
  needle = add(capsule, "line", { class: "cap-needle", x1: 66, y1: -118, x2: 48, y2: -118 });
  add(capsule, "circle", { class: "cap-metal", cx: 66, cy: -118, r: 3.5 });
}

buildWorld();
buildCapsule();

// ----- גודל הציור: במסך צר הנוף גבוה יותר, כדי שיראו יותר שמיים -----
let H = 512;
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
  shownAlt = null; // לצייר מחדש
}
new ResizeObserver(fitScene).observe($("stage"));
fitScene();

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

  const h = Math.round(current); // הגובה שמוצג. הלחץ מחושב ממנו
  if (h === shownAlt) return;
  shownAlt = h;
  const p = pressureAt(h);

  world.setAttribute("transform", `translate(0 ${(floorY + current * K).toFixed(1)})`);
  capsule.setAttribute("transform", `translate(${CAPSULE_X} ${floorY})`);
  const a = Math.PI * (1 - Math.min(p, METER_MAX) / METER_MAX);
  needle.setAttribute("x2", (66 + 18 * Math.cos(a)).toFixed(1));
  needle.setAttribute("y2", (-118 - 18 * Math.sin(a)).toFixed(1));

  meter.set(p);
  altReadout.innerHTML = `בגובה <strong>${altHtml(h)}</strong>`;
  note.hidden = h < PLANE_NOTE_FROM;
});
