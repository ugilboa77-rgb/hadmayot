// =========================================================
// yellowstone.js – החיבור בין המודל, הציור, קו הזמן והפקדים
//
// שלב 3: השעון ורמה 1 (זאבים, אילים, ערבות; פקד: זאבים בפארק).
// הרמות 2–4, התרחישים והמדידות יתווספו בשלבים הבאים.
//
// התערבויות התלמיד נשמרות כרשימת אירועים עם שנה ({year, type, value}).
// אחרי כל שינוי מריצים מחדש את כל ההרצה: העבר לא משתנה (המודל דטרמיניסטי),
// ורק העתיד מחושב מחדש.
// =========================================================
import * as m from "./model.js";
import { setupValley, drawValley, drawLegend } from "./valley.js";
import { createTimeline } from "./timeline.js";
import { createLoop } from "../../shared/kit/loop.js";
import { createLive } from "../../shared/kit/live.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { setupReset } from "../../shared/kit/reset.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";

// ----- הגדרות שאפשר לשנות -----
const SPEEDS = [["1", "1"], ["2", "2"], ["5", "5"]];   // שנים בשנייה
const START_SPEED = "2";
const NARROW_STAGE = 560;      // מתחת לרוחב הזה (בפיקסלים) הסמלים בעמק גדולים יותר

const level = 1;               // שלב 3: רק רמה 1. בורר הרמה יגיע בשלב 4
const p = m.paramsFor(m.DEFAULT_MODEL);

const $ = (id) => document.getElementById(id);
const sim = $("sim");
const live = createLive(sim);
const stage = $("stage");
const svg = setupValley($("valley"));
drawLegend($("legend"), level);

// ----- המצב של העמוד -----
let events = [];               // התערבויות של התלמיד
let run = m.simulate({ level, events });
let year = m.START_YEAR;
let playing = false;
let carry = 0;                 // חלק של שנה שהצטבר בין פריימים

// ----- הפקדים -----
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>';

const playBtn = $("play"), step1 = $("step1"), step10 = $("step10");
const speed = createSegmented($("speed"), { label: "מהירות (שנים בשנייה)", options: SPEEDS, value: START_SPEED });
const wolves = createSegmented($("choices"), {
  label: "זאבים בפארק",
  options: [["on", "כן"], ["off", "לא"]],
  value: "on",
  onChange: (v) => setWolves(v === "on"),
});

function setWolves(on) {
  // שינוי בשנה הנוכחית מחליף שינוי קודם באותה שנה
  events = events.filter((ev) => !(ev.year === year && ev.type === "wolves"));
  events.push({ year, type: "wolves", value: on });
  run = m.simulate({ level, events });
  show();
  live.say(on ? `${year}: 14 זאבים שוחררו בפארק.` : `${year}: כל הזאבים הוצאו מהפארק.`, 0);
}

// ----- התצוגה -----
const out = { year: $("r-year"), W: $("r-W"), E: $("r-E"), V: $("r-V") };
const fmt1 = (v) => v.toLocaleString("he-IL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const timeline = createTimeline($("timeline"), {
  start: m.START_YEAR, end: m.END_YEAR,
  panels: [
    { title: "אילים (אלפים)", max: 25, ticks: [0, 10, 20], series: [{ label: "אילים", color: "var(--series-1)", value: (s) => s.E }] },
    { title: "טורפים (פרטים)", max: 150, ticks: [0, 50, 100, 150], series: [{ label: "זאבים", color: "var(--series-2)", value: (s) => s.W }] },
    { title: "הבית (מדד \u20660–100\u2069)", max: 100, ticks: [0, 50, 100], series: [{ label: "ערבות", color: "var(--series-7)", value: (s) => s.V }] },
  ],
});

function show() {
  const s = m.at(run, year);
  const d = m.display(s);
  drawValley(svg, { ...s, year, level, fear: p.phi * s.W / (s.W + p.W50), big: stage.clientWidth < NARROW_STAGE });
  out.year.textContent = year;
  out.W.textContent = d.W;
  out.E.textContent = fmt1(d.E);
  out.V.textContent = d.V;
  wolves.set(s.wolvesOn ? "on" : "off");
  timeline.update({ states: run.states, year, marks: [...new Set(events.map((ev) => ev.year))] });
  const atEnd = year >= m.END_YEAR;
  step1.disabled = step10.disabled = playBtn.disabled = atEnd;
  if (atEnd && playing) setPlaying(false);
}

/** משפט קצר לקורא המסך: רק מה רואים, בלי הסבר */
function summary() {
  const d = m.display(m.at(run, year));
  return `${year}. זאבים: ${d.W}. אילים: ${fmt1(d.E)} אלף. ערבות: ${d.V} אחוזים.`;
}

function advance(n) {
  const target = Math.min(m.END_YEAR, year + n);
  if (target === year) return;
  const decade = Math.floor(target / 10) > Math.floor(year / 10);
  year = target;
  show();
  if (!playing) live.say(summary());
  else if (decade) live.say(summary(), 0);
  if (year >= m.END_YEAR) live.say(`${summary()} ההרצה הגיעה לסוף, ${m.END_YEAR}.`, 0);
}

function setPlaying(on, quiet = false) {
  playing = on;
  carry = 0;
  playBtn.innerHTML = `${on ? ICON_PAUSE : ICON_PLAY}<span>${on ? "עצירה" : "הרצה"}</span>`;
  if (!on && !quiet && year < m.END_YEAR) live.say(summary());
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

// כשהרוחב משתנה, הסמלים בעמק עשויים להחליף גודל
new ResizeObserver(() => show()).observe(stage);

setupFullscreen($("full"), sim);
setupReset($("reset"), () => {
  setPlaying(false, true);
  events = [];
  run = m.simulate({ level, events });
  year = m.START_YEAR;
  speed.set(START_SPEED);
  show();
}, live);

setPlaying(false, true);
show();
