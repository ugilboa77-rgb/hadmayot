// =========================================================
// yellowstone.js – החיבור בין המודל, הציור, קו הזמן, רשת המזון והפקדים
//
// רמות 1–4. הרמה והתרחיש נקבעים גם בכתובת:
//   index.html?level=2&scenario=history
//
// התערבויות התלמיד נשמרות כרשימת אירועים עם שנה ({year, type, value}).
// אחרי כל שינוי מריצים מחדש את כל ההרצה: העבר לא משתנה (המודל דטרמיניסטי),
// ורק העתיד מחושב מחדש. שינוי רמה או תרחיש מתחיל מחדש מ-1900.
// ברמה 4 (שולחן החוקר) שינוי של מודל, מזג אוויר או הנחה משנה את כל ההרצה, גם את העבר,
// והשנה הנוכחית נשארת. כך רואים מיד אם ההנחה החדשה עדיין מתאימה לעבר.
// =========================================================
import * as m from "./model.js";
import { setupValley, drawValley, drawLegend } from "./valley.js";
import { createTimeline } from "./timeline.js";
import { createFoodWeb } from "./foodweb.js";
import { createLoop } from "../../shared/kit/loop.js";
import { createLive } from "../../shared/kit/live.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { createSlider } from "../../shared/kit/slider.js";
import { setupReset } from "../../shared/kit/reset.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";
import { createMeasurements } from "../../shared/kit/measurements.js";
import { createChart } from "../../shared/kit/chart.js";

// ----- הגדרות שאפשר לשנות -----
const SPEEDS = [["1", "1"], ["2", "2"], ["5", "5"]];   // שנים בשנייה
const START_SPEED = "2";
const NARROW_STAGE = 560;      // מתחת לרוחב הזה (בפיקסלים) הסמלים בעמק גדולים יותר
const BEAVERS_ON = 4;          // כמה מושבות בונים חוזרות כשמדליקים "בונים" (כמו שנה אחת בתוכנית ההשבה)
const MAX_LEVEL = 4;
const SCENARIO_END = m.HISTORY_END;   // ברמות 1–3 התרחישים נעצרים ב-2025. "חקירה חופשית" ורמה 4: עד 2060
const START_MODEL = "combined"; // המודל שנבחר כשנכנסים לרמה 4 (סבב שיפורים 1: המשולב, כמו ברמות 1–3)
const START_SEED = 1;          // מספר ההגרלה הראשון. אותו מספר = אותה הרצה, כך שמורה יכול לבקש מכולם אותו מספר
const START_COUNTS = "on";     // הספירות האמיתיות מוצגות בהתחלה (רמה 4)
const FIVE = 5;                // "הרצה 5 פעמים"
const MAX_COMPARE = 3;         // כמה הרצות שמורות להשוואה (הישנה נמחקת)

// ----- לוח "הנחות המודל" (רמה 4). כל מחוון 0–100, והמספר במודל מחושב ממנו -----
// base(model): הערך המקורי. to(v): המספר במודל. from(x): המיקום של המחוון
const R = m.PARAM_RANGES;
const lin = (k) => ({ to: (v) => R[k].min + (R[k].max - R[k].min) * v / 100, from: (x) => (x - R[k].min) / (R[k].max - R[k].min) * 100 });
const ASSUME = [
  { key: "aW", label: "כמה אילים כל זאב טורף", startLabel: "מעט", endLabel: "הרבה", base: (md) => m.paramsFor(md).aW, ...lin("aW") },
  { key: "phi", label: "כמה הזאבים מרחיקים את האילים מהגדות (פחד)", startLabel: "בכלל לא", endLabel: "הרבה", base: (md) => m.paramsFor(md).phi, ...lin("phi") },
  {
    key: "gw", label: "כמה מהר מי התהום משתנים", startLabel: "לאט", endLabel: "מהר", base: () => 1,
    // 50 = הכיול (1). מתחתיו עד 0.25, מעליו עד 2.5
    to: (v) => (v <= 50 ? R.gw.min + (1 - R.gw.min) * v / 50 : 1 + (R.gw.max - 1) * (v - 50) / 50),
    from: (x) => (x <= 1 ? (x - R.gw.min) / (1 - R.gw.min) * 50 : 50 + (x - 1) / (R.gw.max - 1) * 50),
  },
  { key: "rE", label: "קצב הגידול של האילים", startLabel: "לאט", endLabel: "מהר", base: () => m.PARAMS.rE, ...lin("rE") },
];
const MODEL_NOTES = {
  combined: "באמצע בין שתי ההשערות. כמו ברמות ⁦1–3⁩.",
  fear: "ההשערה: הזאבים משנים בעיקר את ההתנהגות של האילים.",
  predation: "ההשערה: הזאבים משנים בעיקר את המספר של האילים.",
};
/** השם של מודל לתצוגה. למשולב אין רשומה ב-MODELS, כי הוא הפרמטרים הרגילים */
const modelName = (md) => m.MODELS[md]?.name ?? "המודל המשולב";
const FUTURE_CARD = { year: m.HISTORY_END, card: "מכאן והלאה יש רק מודל. אין ספירות אמיתיות להשוות אליהן." };

// ----- הרמות והתרחישים לתלמיד -----
const LEVEL_OPTIONS = [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]];   // השם של הרמה מופיע מתחת לבורר
const SCENARIO_LIST = [
  // [מפתח, מאיזו רמה, הסבר קצר מתחת לבורר]
  ["free", 1, "העמק כמו ב-1900, בלי אירועים. אתם מחליטים מה לשנות."],
  ["history", 1, "האירועים האמיתיים, ⁦1900–2025⁩. בכל אירוע ההרצה נעצרת."],
  ["noBeavers", 2, "מה אם: עמק בלי בונים בכלל. הזאבים נעלמים וחוזרים כמו בהיסטוריה."],
  ["restored", 2, "מה אם: כמו בהיסטוריה, ובנוסף משיבים 4 מושבות בונים בכל שנה, ⁦1996–2025⁩. זו לא ההיסטוריה של הפארק."],
  ["noHunt", 3, "מה אם: כמו בהיסטוריה, אבל בלי ציד בכלל."],
  ["wolvesStay", 1, "מה אם: כמו בהיסטוריה, אבל הזאבים לא נהרגים."],
  ["early", 1, "מה אם: כמו בהיסטוריה, אבל הזאבים מושבים ב-1970 ולא ב-1995."],
];

const $ = (id) => document.getElementById(id);
const sim = $("sim");
const live = createLive(sim);
const stage = $("stage");
const svg = setupValley($("valley"));
let p = m.paramsFor(m.DEFAULT_MODEL);   // הפרמטרים של ההרצה עכשיו

// ----- הכתובת -----
const params = new URLSearchParams(location.search);
const urlLevel = Math.round(Number(params.get("level")));
let level = urlLevel >= 1 && urlLevel <= MAX_LEVEL ? urlLevel : 1;
let scenario = SCENARIO_LIST.some(([k, lv]) => k === params.get("scenario") && lv <= level) ? params.get("scenario") : "free";

// ----- המצב של העמוד -----
let events = [];               // התערבויות של התלמיד
let run;
let year = m.START_YEAR;
let playing = false;
let carry = 0;                 // חלק של שנה שהצטבר בין פריימים
let resumeAfterCard = false;
// רמה 4
let model = START_MODEL;
let randomWeather = false;
let seed = START_SEED;
let five = false;              // "הרצה 5 פעמים" פועל
let fiveRuns = [];
let overrides = {};            // ההנחות ששונו: { aW: 0.03, ... }
let compares = [];             // הרצות שמורות: { states, upTo, desc }

const endYear = () => (scenario === "free" || level === 4 ? m.END_YEAR : SCENARIO_END);
const scenarioEvents = () => m.SCENARIOS[scenario].events;
function recompute() {
  const opts = { level, events: [...scenarioEvents(), ...events], endYear: endYear() };
  if (level === 4) {
    Object.assign(opts, { model, params: overrides, seed: randomWeather ? seed : null });
    p = m.paramsFor(model, overrides);
  } else {
    p = m.paramsFor(m.DEFAULT_MODEL);
  }
  run = m.simulate(opts);
  // 5 הרצות נוספות, כל אחת עם מספר הגרלה אחר (קבוע לפי מספר ההגרלה הראשי)
  fiveRuns = level === 4 && randomWeather && five
    ? Array.from({ length: FIVE }, (_, k) => m.simulate({ ...opts, seed: seed + k + 1 }))
    : [];
}

// ----- הפקדים -----
createSegmented($("level"), { label: "רמה", options: LEVEL_OPTIONS, value: String(level), onChange: (v) => setLevel(Number(v)) });
const scenarioSel = $("scenario");
scenarioSel.addEventListener("change", () => setScenario(scenarioSel.value));

const playBtn = $("play"), step1 = $("step1"), step10 = $("step10");
const speed = createSegmented($("speed"), { label: "מהירות (שנים בשנייה)", options: SPEEDS, value: START_SPEED });
const wolves = createSegmented($("wolves"), {
  label: "זאבים בפארק", options: [["on", "כן"], ["off", "לא"]], value: "on",
  onChange: (v) => intervene("wolves", v === "on"),
});
const beavers = createSegmented($("beavers"), {
  label: "בונים בעמק", options: [["on", "כן"], ["off", "לא"]], value: "on",
  onChange: (v) => intervene("beavers", v === "on"),
});
const hunt = createSegmented($("hunt"), {
  label: "ציד אילים", options: m.HUNT.map((h) => [String(h.key), h.name]), value: String(m.INITIAL.hunt),
  onChange: (v) => intervene("hunt", Number(v)),
});

// ----- רמה 4: שולחן החוקר -----
const modelCtl = createSegmented($("model"), {
  label: "מודל", options: [["combined", "משולב"], ["fear", "פחד"], ["predation", "טריפה"]], value: model,   // קצר, כדי ששלוש האפשרויות ייכנסו בשורה אחת ב-360 (השם המלא בהודעה ובהסבר)
  onChange: (v) => {
    model = v;
    // המחוונים של המודל (טריפה ופחד) חוזרים לערכים של המודל שנבחר. קצב מי התהום והאילים נשארים
    delete overrides.aW; delete overrides.phi;
    labChanged(`${modelName(v)}. ${MODEL_NOTES[v]}`);
  },
});
const weatherCtl = createSegmented($("weather"), {
  label: "מזג אוויר", options: [["avg", "ממוצע וקבוע"], ["random", "אקראי"]], value: "avg",
  onChange: (v) => {
    randomWeather = v === "random";
    labChanged(randomWeather ? `מזג אוויר אקראי. מספר ההגרלה: ${seed}.` : "מזג אוויר ממוצע וקבוע.");
  },
});
const countsCtl = createSegmented($("counts"), {
  label: "ספירות אמיתיות בקו הזמן", options: [["on", "כן"], ["off", "לא"]], value: START_COUNTS,
  onChange: (v) => { applyPanels(); show(); live.say(v === "on" ? "הספירות האמיתיות מוצגות בקו הזמן." : "הספירות האמיתיות הוסתרו.", 0); },
});
$("seed-new").addEventListener("click", () => {
  seed = 1 + Math.floor(Math.random() * 99999);
  labChanged(`הגרלה חדשה. מספר ההגרלה: ${seed}.`);
});
$("five").addEventListener("click", () => {
  five = !five;
  labChanged(five ? `נוספו 5 הרצות, כל אחת עם מזג אוויר אחר. הן מופיעות בקו הזמן כקווים דקים.` : "5 ההרצות הוסתרו.");
});
const sliders = ASSUME.map((a) => {
  const sl = createSlider(document.getElementById("assume"), {
    label: a.label, min: 0, max: 100, step: 1, value: Math.round(a.from(a.base(model))),
    startLabel: a.startLabel, endLabel: a.endLabel,
    onInput: (v) => {
      const x = a.to(v);
      // הערך המקורי לא נשמר כשינוי
      if (Math.abs(v - Math.round(a.from(a.base(model)))) < 0.5) delete overrides[a.key];
      else overrides[a.key] = x;
      labChanged(`${a.label}: ${v}. ההרצה כולה חושבה מחדש.`, 600);
    },
  });
  return { a, sl };
});
$("assume-reset").addEventListener("click", () => {
  overrides = {};
  labChanged("ההנחות חזרו להנחות המקוריות של המודל.");
});
// רשימת הספירות והמקורות
$("counts-list").replaceChildren(...m.REAL_COUNTS.map((r) => {
  const li = document.createElement("li");
  const n = r.note || r.count.toLocaleString("he-IL");
  li.innerHTML = `<strong>${r.year}:</strong> ${n}. מקור: <bdi dir="ltr"></bdi>`;
  li.querySelector("bdi").textContent = r.source;
  return li;
}));

/** שינוי בשולחן החוקר: ההרצה כולה מחושבת מחדש, והשנה נשארת */
function labChanged(msg, delay = 0) {
  syncLab();
  hideCard();
  recompute();
  show();
  live.say(msg, delay);
}
/** הפקדים של שולחן החוקר לפי המצב */
function syncLab() {
  modelCtl.set(model);
  weatherCtl.set(randomWeather ? "random" : "avg");
  $("model-note").textContent = MODEL_NOTES[model];
  $("seed-box").hidden = !randomWeather;
  $("seed").textContent = seed;
  $("five").setAttribute("aria-pressed", String(five));
  $("five").textContent = five ? "הסתרת 5 ההרצות" : "הרצה 5 פעמים";
  for (const { a, sl } of sliders) sl.set(Math.round(a.from(overrides[a.key] ?? a.base(model))));
  $("assume-note").hidden = Object.keys(overrides).length === 0;
}

// ----- השוואת הרצות (בכל הרמות) -----
$("compare-save").addEventListener("click", () => {
  const parts = [`רמה ${level}`, m.SCENARIOS[scenario].name];
  if (level === 4) {
    parts.push(modelName(model));
    if (randomWeather) parts.push(`הגרלה ${seed}`);
    if (Object.keys(overrides).length) parts.push("הנחות ששונו");
  }
  if (events.length) parts.push("עם שינויים שלכם");
  compares.push({ states: run.states, upTo: year, desc: `${parts.join(", ")}, עד ${year}` });
  if (compares.length > MAX_COMPARE) compares.shift();
  showCompares();
  show();
  live.say(`ההרצה נשמרה להשוואה. היא תופיע בקו הזמן כקו דק ושקוף. שמורות ${compares.length} מתוך ${MAX_COMPARE}.`, 0);
});
$("compare-clear").addEventListener("click", () => {
  compares = [];
  showCompares();
  show();
  $("compare-save").focus();
  live.say("ההשוואות נמחקו.", 0);
});
function showCompares() {
  const list = $("compare-list");
  list.hidden = $("compare-clear").hidden = compares.length === 0;
  list.replaceChildren(...compares.map((c) => Object.assign(document.createElement("li"), { textContent: c.desc })));
}

// ----- כפתורי "i": משפט אחד על מה שהמודל מניח -----
document.querySelectorAll("#sim .yv-ctl[data-info]").forEach((ctl, i) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "yv-i";
  btn.innerHTML = '<span aria-hidden="true">i</span>';
  const name = ctl.querySelector(".control-label")?.textContent || "";
  btn.setAttribute("aria-label", `מה המודל מניח: ${name}`);
  btn.setAttribute("aria-expanded", "false");
  const text = document.createElement("p");
  text.className = "yv-i-text";
  text.id = `info-${i}`;
  text.hidden = true;
  text.textContent = ctl.dataset.info;
  btn.setAttribute("aria-controls", text.id);
  btn.addEventListener("click", () => {
    text.hidden = !text.hidden;
    btn.setAttribute("aria-expanded", String(!text.hidden));
  });
  ctl.append(btn, text);
});

// ----- "על ההדמיה" ו"מה המודל לא יודע" -----
function disclosure(btn, box) {
  btn.addEventListener("click", () => {
    box.hidden = !box.hidden;
    btn.setAttribute("aria-expanded", String(!box.hidden));
  });
}
disclosure($("about-btn"), $("about"));
disclosure($("unknown-btn"), $("unknown"));
$("unknown-show").addEventListener("click", () => {
  // קודם כותבים 3 ניחושים, ורק אחר כך הרשימה
  $("unknown-ask").hidden = true;
  $("unknown-list").hidden = false;
  $("unknown-list").focus();
});

/** התערבות של התלמיד בשנה הנוכחית. שינוי חוזר באותה שנה מחליף את הקודם */
function intervene(type, value) {
  const same = (ev) => ev.type === type || (type === "beavers" && ev.type === "beaverRelease");
  events = events.filter((ev) => !(ev.year === year && same(ev)));
  events.push({ year, type, value });
  if (type === "beavers" && value) events.push({ year, type: "beaverRelease", value: BEAVERS_ON });
  hideCard();
  recompute();
  show();
  const msg = {
    wolves: value ? "14 זאבים שוחררו בפארק." : "כל הזאבים הוצאו מהפארק.",
    beavers: value ? `${BEAVERS_ON} מושבות בונים הוחזרו לעמק.` : "כל הבונים הוצאו מהעמק.",
    hunt: `הציד: ${m.HUNT[value]?.name}.`,
  }[type];
  live.say(`${year}: ${msg}`, 0);
}

// ----- התצוגה -----
const out = { year: $("r-year"), W: $("r-W"), E: $("r-E"), V: $("r-V"), B: $("r-B"), G: $("r-G"), weather: $("r-weather") };
/** מזג האוויר של השנה, במילים (רמה 4) */
function weatherText(s) {
  if (!randomWeather || !s.weather) return "ממוצע";
  if (s.weather.harsh) return "חורף קשה";
  if (s.weather.rain > 1.05) return "שנה גשומה";
  if (s.weather.rain < 0.95) return "שנה יבשה";
  return "רגיל";
}
const fmt1 = (v) => v.toLocaleString("he-IL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const PANELS = {
  elk: (lv, counts) => ({
    title: counts ? "אילים (אלפים). מעוין: ספירה אמיתית" : "אילים (אלפים)", max: 25, ticks: [0, 10, 20],
    series: [{ label: "אילים", color: "var(--series-1)", value: (s) => s.E }],
    // הספירות האמיתיות: באותה יחידה (אלפים)
    dots: counts ? m.REAL_COUNTS.map((r) => ({ year: r.year, value: r.count / 1000, below: !!r.below })) : [],
  }),
  pred: (lv) => ({
    title: lv >= 3 ? "טורפים (זאבים בפרטים, השאר במדד)" : "טורפים (פרטים)", max: 150, ticks: [0, 50, 100, 150],
    series: [
      { label: "זאבים", color: "var(--series-2)", value: (s) => s.W },
      ...(lv >= 3 ? [
        { label: "דובים ופומות", color: "var(--series-4)", value: (s) => s.P },
        { label: "קויוטים", color: "var(--series-5)", value: (s) => s.C },
      ] : []),
    ],
  }),
  home: (lv) => ({
    title: "הבית (מדד ⁦0–100⁩)", max: 100, ticks: [0, 50, 100],
    series: [
      { label: "ערבות", color: "var(--series-7)", value: (s) => s.V },
      ...(lv >= 2 ? [
        // בונים בקו: מושבות × 5, כדי שיתאימו לסקאלה 0–100. בטבלה: מושבות
        { label: "בונים", tableLabel: "בונים (מושבות)", color: "var(--series-4)", value: (s) => s.B * 100 / m.VARS.B.max, tableValue: (s) => s.B },
        { label: "מי תהום", color: "var(--series-3)", value: (s) => s.G * 100 },
      ] : []),
      ...(lv >= 3 ? [{ label: "ביזונים", color: "var(--series-5)", value: (s) => s.Bi }] : []),
    ],
  }),
};
const timeline = createTimeline($("timeline"), {
  start: m.START_YEAR, end: m.END_YEAR,
  panels: [PANELS.elk(1, false), PANELS.pred(1), PANELS.home(1)],
});
const countsOn = () => level === 4 && countsCtl.value === "on";
function applyPanels() {
  timeline.setPanels([PANELS.elk(level, countsOn()), PANELS.pred(level), PANELS.home(level)]);
}

// רשת המזון: הייחוס לעובי החצים הוא ההיסטוריה וההרצה החופשית, ברמה 3
const web = createFoodWeb($("web"), $("web-info"), [
  m.simulate({ level: 3, events: m.SCENARIOS.history.events }),
  m.simulate({ level: 3 }),
  // רמה 4: שני המודלים (לכל אחד הפרמטרים שלו), כדי שהחצים לא יגיעו לעובי המקסימלי מוקדם מדי
  ...Object.keys(m.MODELS).map((k) => Object.assign(m.simulate({ level: 4, model: k, events: m.SCENARIOS.history.events }), { p: m.paramsFor(k) })),
], p);

/** סימונים בקו הזמן: אירועים של התרחיש (רק הראשון בכל רצף של שנים) והתערבויות של התלמיד */
function marks() {
  const list = [];
  const seen = new Set();
  const evs = scenarioEvents();
  for (const ev of evs) {
    const startOfRun = !evs.some((e) => e.type === ev.type && e.year === ev.year - 1);
    if ((ev.card || startOfRun) && !seen.has(ev.year)) { seen.add(ev.year); list.push({ year: ev.year, kind: "scenario" }); }
  }
  for (const y of new Set(events.map((ev) => ev.year))) list.push({ year: y, kind: "student" });
  return list;
}

function show() {
  const s = m.at(run, year);
  const d = m.display(s);
  drawValley(svg, { ...s, year, level, fear: p.phi * s.W / (s.W + p.W50), big: stage.clientWidth < NARROW_STAGE });
  web.update(s, level, stage.clientWidth < NARROW_STAGE, p);
  out.year.textContent = year;
  out.W.textContent = d.W;
  out.E.textContent = fmt1(d.E);
  out.V.textContent = d.V;
  out.B.textContent = d.B;
  out.G.textContent = d.G;
  out.weather.textContent = weatherText(s);
  wolves.set(s.wolvesOn ? "on" : "off");
  beavers.set(s.beaversOn ? "on" : "off");
  hunt.set(String(s.hunt));
  timeline.update({
    states: run.states, year, marks: marks(),
    ghosts: [
      ...compares.map((c) => ({ states: c.states, upTo: c.upTo, kind: "compare" })),
      ...fiveRuns.map((r) => ({ states: r.states, kind: "five" })),
    ],
    shade: level === 4 ? { from: m.HISTORY_END, label: "עתיד: רק מודל" } : null,
  });
  showKey();
  const atEnd = year >= endYear();
  step1.disabled = step10.disabled = playBtn.disabled = atEnd;
  if (atEnd && playing) setPlaying(false, true);
}

/** המקרא מתחת לקו הזמן: מה כל סימון מיוחד */
function showKey() {
  const t = [];
  if (level === 4) t.push(`אזור אפור: אחרי ${m.HISTORY_END}, עתיד שיש בו רק מודל.`);
  if (countsOn()) t.push("מעוין: ספירה אמיתית (חץ למטה: פחות מהמספר).");
  if (fiveRuns.length) t.push("קווים דקים: 5 הרצות נוספות, כל אחת עם מזג אוויר אחר.");
  if (compares.length) t.push("קווים דקים ושקופים: הרצות ששמרתם להשוואה.");
  $("tl-key").textContent = t.join(" ");
  $("tl-key").hidden = t.length === 0;
}

/** משפט קצר לקורא המסך: רק מה רואים, בלי הסבר */
function summary() {
  const d = m.display(m.at(run, year));
  let t = `${year}. זאבים: ${d.W}. אילים: ${fmt1(d.E)} אלף. ערבות: ${d.V} אחוזים.`;
  if (level >= 2) t += ` בונים: ${d.B} מושבות. מי תהום: ${d.G}.`;
  return t;
}

// ----- כרטיסי אירועים (בתרחישים) -----
const card = $("card");
function cardIn(from, to) {
  // ברמה 4 התרחישים ממשיכים אחרי 2025, ושם יש כרטיס: מכאן רק מודל
  const extra = level === 4 && scenario !== "free" ? [FUTURE_CARD] : [];
  return [...scenarioEvents(), ...extra].filter((ev) => ev.card && ev.year > from && ev.year <= to).sort((a, b) => a.year - b.year)[0];
}
function showCard(ev) {
  $("card-year").textContent = ev.year;
  $("card-text").textContent = ev.card;
  card.hidden = false;
  live.say(`${ev.year}: ${ev.card}`, 0);
  // מי שעובד במקלדת בתוך ההדמיה עובר לכפתור "המשך"
  if (sim.contains(document.activeElement)) $("card-go").focus();
}
function hideCard() { card.hidden = true; }
$("card-go").addEventListener("click", () => {
  hideCard();
  playBtn.focus();
  if (resumeAfterCard) setPlaying(true);
});

function advance(n) {
  hideCard();
  let target = Math.min(endYear(), year + n);
  if (target === year) return;
  const ev = cardIn(year, target);
  if (ev) target = ev.year;
  const decade = Math.floor(target / 10) > Math.floor(year / 10);
  year = target;
  show();
  if (ev) {
    resumeAfterCard = playing;
    if (playing) setPlaying(false, true);
    showCard(ev);
    return;
  }
  if (!playing) live.say(summary());
  else if (decade) live.say(summary(), 0);
  if (year >= endYear()) live.say(`${summary()} ההרצה הגיעה לסוף, ${endYear()}.`, 0);
}

const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>';
function setPlaying(on, quiet = false) {
  playing = on;
  carry = 0;
  if (on) hideCard();
  playBtn.innerHTML = `${on ? ICON_PAUSE : ICON_PLAY}<span>${on ? "עצירה" : "הרצה"}</span>`;
  if (!on && !quiet && year < endYear()) live.say(summary());
}

playBtn.addEventListener("click", () => setPlaying(!playing));
step1.addEventListener("click", () => advance(1));
step10.addEventListener("click", () => advance(10));

createLoop(sim, (dt) => {
  if (!playing) return;
  carry += dt * Number(speed.value);
  if (carry >= 1) {
    const n = Math.floor(carry);
    carry -= n;
    advance(n);
  }
});

// ----- לשוניות: העמק / רשת המזון -----
const tabs = [$("tab-valley"), $("tab-web")];
const panels = [$("panel-valley"), $("panel-web")];
function selectTab(i, focus = false) {
  tabs.forEach((t, j) => {
    t.setAttribute("aria-selected", String(i === j));
    t.tabIndex = i === j ? 0 : -1;
    panels[j].hidden = i !== j;
  });
  if (focus) tabs[i].focus();
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(i));
  t.addEventListener("keydown", (e) => {
    // חצים עוברים בין שתי הלשוניות
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      selectTab((i + 1) % tabs.length, true);
    }
  });
});

// ----- מדידות וגרף -----
// הסדרה לפי המצב בשנת המדידה: יש זאבים? יש בונים? (לפי המספרים שהתלמיד רואה)
// ברמה 1 אין בונים בהדמיה (במודל הם מוקפאים), ולכן שם המצב הוא רק זאבים / בלי זאבים (אודי בחר)
const STATES = ["זאבים ובונים", "זאבים בלי בונים", "בונים בלי זאבים", "בלי זאבים ובלי בונים", "זאבים", "בלי זאבים"];
const stateOf = (d) => (level === 1 ? (d.W > 0 ? 4 : 5) : (d.W > 0 ? 0 : 2) + (d.B > 0 ? 0 : 1));
const ok = (f) => (v) => (Number.isFinite(v) ? f(v) : undefined);   // שמירה פגומה לא נטענת

const chart = createChart($("chart"), {
  x: [
    { key: "E", label: "אילים (אלפים)", name: "אילים", max: 25, step: 5 },
    { key: "G", label: "מי תהום (⁦0–100⁩)", name: "מי תהום", max: 100, step: 20 },
    { key: "year", label: "שנה", name: "שנה", min: m.START_YEAR, max: m.END_YEAR, step: 20, format: (v) => String(v) },
  ],
  y: { key: "V", label: "ערבות בגדות (%)", max: 100, step: 20 },
  series: STATES,
  seriesOf: (row) => row.state,
});
const table = createMeasurements($("table"), {
  title: "הזאבים של ילוסטון",
  storageKey: "yellowstone", // שונה בכל הדמיה
  caption: "המדידות שלי",
  columns: [
    { key: "year", label: "שנה", format: ok(String) },
    { key: "state", label: "מצב", format: (k) => STATES[k] },
    { key: "E", label: "אילים (אלפים)", format: ok(fmt1) },
    { key: "W", label: "זאבים" },
    { key: "V", label: "ערבות (%)", result: true },
    { key: "G", label: "מי תהום" },   // קצר, כדי שהכותרת לא תישבר. הטווח כתוב בציר של הגרף
  ],
  seriesOf: (row) => (STATES[row.state] ? row.state : -1),
  live,
  onChange: (rows) => {
    chart.draw(rows);
    $("record-status").textContent = rows.length ? `בטבלה: ${rows.length}` : "";
  },
});
$("record").addEventListener("click", () => {
  // תמונת מצב של השנה הנוכחית, במספרים שמוצגים לתלמיד
  const d = m.display(m.at(run, year));
  const row = table.add({ year, state: stateOf(d), E: d.E, W: d.W, V: d.V, G: d.G });
  $("record-status").textContent = `מדידה ${row.n} נרשמה`;
  live.say(`מדידה ${row.n} נרשמה. ${year}, ${STATES[row.state]}. אילים: ${fmt1(d.E)} אלף. זאבים: ${d.W}. ערבות: ${d.V} אחוזים. מי תהום: ${d.G}.`, 0);
});

// ----- רמה ותרחיש -----
function applyLevel() {
  sim.dataset.level = level;
  // מה שלא שייך לרמה מוסתר (לא רק מושבת)
  // גם השאלות של "מה גיליתם?" לרמות 3 ו-4
  document.querySelectorAll("[data-level]").forEach((e) => { e.hidden = Number(e.dataset.level) > level; });
  $("tabs").hidden = level < 2;
  if (level < 2) selectTab(0);
  drawLegend($("legend"), level);
  applyPanels();
  syncLab();
  // התרחישים של הרמה
  scenarioSel.replaceChildren(...SCENARIO_LIST.filter(([, lv]) => lv <= level).map(([k]) => new Option(m.SCENARIOS[k].name, k)));
  if (!SCENARIO_LIST.some(([k, lv]) => k === scenario && lv <= level)) scenario = "free";
  scenarioSel.value = scenario;
  $("level-note").textContent = `רמה ${level}: ${m.LEVELS[level].name}`;
  $("scenario-note").textContent = SCENARIO_LIST.find(([k]) => k === scenario)[2];
}

function restart() {
  setPlaying(false, true);
  hideCard();
  events = [];
  year = m.START_YEAR;
  recompute();
  show();
}
function setLevel(lv) {
  level = lv;
  applyLevel();
  restart();
  live.say(`רמה ${lv}: ${m.LEVELS[lv].name}. ההדמיה חזרה ל-1900.`, 0);
}
function setScenario(key) {
  scenario = key;
  applyLevel();
  restart();
  live.say(`תרחיש: ${m.SCENARIOS[key].name}. ההדמיה חזרה ל-1900.`, 0);
}

// כשהרוחב משתנה, הסמלים בעמק עשויים להחליף גודל
new ResizeObserver(() => show()).observe(stage);

setupFullscreen($("full"), sim);
setupReset($("reset"), () => {
  // איפוס: השנה, ההתערבויות והפקדים של רמה 4 חוזרים להתחלה. הרמה, התרחיש וההשוואות נשארים
  model = START_MODEL; randomWeather = false; seed = START_SEED; five = false; overrides = {};
  countsCtl.set(START_COUNTS);
  applyPanels();
  syncLab();
  restart();
  speed.set(START_SPEED);
  selectTab(0);
}, live);

applyLevel();
restart();
