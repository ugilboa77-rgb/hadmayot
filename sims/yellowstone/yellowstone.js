// =========================================================
// yellowstone.js – החיבור בין המודל, הציור, קו הזמן, רשת המזון והפקדים
//
// רמות 1–3 (רמה 4 תתווסף בשלב 5). הרמה והתרחיש נקבעים גם בכתובת:
//   index.html?level=2&scenario=history
//
// התערבויות התלמיד נשמרות כרשימת אירועים עם שנה ({year, type, value}).
// אחרי כל שינוי מריצים מחדש את כל ההרצה: העבר לא משתנה (המודל דטרמיניסטי),
// ורק העתיד מחושב מחדש. שינוי רמה או תרחיש מתחיל מחדש מ-1900.
// =========================================================
import * as m from "./model.js";
import { setupValley, drawValley, drawLegend } from "./valley.js";
import { createTimeline } from "./timeline.js";
import { createFoodWeb } from "./foodweb.js";
import { createLoop } from "../../shared/kit/loop.js";
import { createLive } from "../../shared/kit/live.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { setupReset } from "../../shared/kit/reset.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";

// ----- הגדרות שאפשר לשנות -----
const SPEEDS = [["1", "1"], ["2", "2"], ["5", "5"]];   // שנים בשנייה
const START_SPEED = "2";
const NARROW_STAGE = 560;      // מתחת לרוחב הזה (בפיקסלים) הסמלים בעמק גדולים יותר
const BEAVERS_ON = 4;          // כמה מושבות בונים חוזרות כשמדליקים "בונים" (כמו שנה אחת בתוכנית ההשבה)
const MAX_LEVEL = 3;           // רמה 4 תתווסף בשלב 5
const SCENARIO_END = m.HISTORY_END;   // ברמות 1–3 התרחישים נעצרים ב-2025. "חקירה חופשית" עד 2060

// ----- הרמות והתרחישים לתלמיד -----
const LEVEL_OPTIONS = [["1", "1"], ["2", "2"], ["3", "3"]];   // השם של הרמה מופיע מתחת לבורר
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
const p = m.paramsFor(m.DEFAULT_MODEL);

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

const endYear = () => (scenario === "free" ? m.END_YEAR : SCENARIO_END);
const scenarioEvents = () => m.SCENARIOS[scenario].events;
function recompute() {
  run = m.simulate({ level, events: [...scenarioEvents(), ...events], endYear: endYear() });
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
const out = { year: $("r-year"), W: $("r-W"), E: $("r-E"), V: $("r-V"), B: $("r-B"), G: $("r-G") };
const fmt1 = (v) => v.toLocaleString("he-IL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const PANELS = {
  elk: { title: "אילים (אלפים)", max: 25, ticks: [0, 10, 20], series: [{ label: "אילים", color: "var(--series-1)", value: (s) => s.E }] },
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
  panels: [PANELS.elk, PANELS.pred(1), PANELS.home(1)],
});

// רשת המזון: הייחוס לעובי החצים הוא ההיסטוריה וההרצה החופשית, ברמה 3
const web = createFoodWeb($("web"), $("web-info"), [
  m.simulate({ level: 3, events: m.SCENARIOS.history.events }),
  m.simulate({ level: 3 }),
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
  web.update(s, level, stage.clientWidth < NARROW_STAGE);
  out.year.textContent = year;
  out.W.textContent = d.W;
  out.E.textContent = fmt1(d.E);
  out.V.textContent = d.V;
  out.B.textContent = d.B;
  out.G.textContent = d.G;
  wolves.set(s.wolvesOn ? "on" : "off");
  beavers.set(s.beaversOn ? "on" : "off");
  hunt.set(String(s.hunt));
  timeline.update({ states: run.states, year, marks: marks() });
  const atEnd = year >= endYear();
  step1.disabled = step10.disabled = playBtn.disabled = atEnd;
  if (atEnd && playing) setPlaying(false, true);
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
  return scenarioEvents().filter((ev) => ev.card && ev.year > from && ev.year <= to).sort((a, b) => a.year - b.year)[0];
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

// ----- רמה ותרחיש -----
function applyLevel() {
  sim.dataset.level = level;
  // מה שלא שייך לרמה מוסתר (לא רק מושבת)
  document.querySelectorAll("#sim [data-level]").forEach((e) => { e.hidden = Number(e.dataset.level) > level; });
  $("tabs").hidden = level < 2;
  if (level < 2) selectTab(0);
  drawLegend($("legend"), level);
  timeline.setPanels([PANELS.elk, PANELS.pred(level), PANELS.home(level)]);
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
  // איפוס: השנה וההתערבויות חוזרות להתחלה. הרמה והתרחיש נשארים
  restart();
  speed.set(START_SPEED);
  selectTab(0);
}, live);

applyLevel();
restart();
