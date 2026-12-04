// =========================================================
// model.js – המודל של הדמיית הזאבים של ילוסטון
//
// מודל איכותי, לא כמותי: הוא מראה מגמות, והמספרים בו לא אמיתיים.
// צעד אחד = שנה אחת. בלי DOM: רק פונקציות טהורות, כדי שאפשר יהיה לבדוק אותן לבד
// (tools/test-yellowstone.html).
//
// הכיול אושר על ידי אודי ב-3.12.2026: docs/calibration-yellowstone.md
// לא משנים את המספרים כאן בלי אישור חדש.
// כל מספר שמסומן "כיול" הוא הנחה שנבחרה כדי שהמגמות יתאימו לעבר, ולא מדידה.
// =========================================================

// ----- שנים -----
export const START_YEAR = 1900;
export const HISTORY_END = 2025; // סוף ההיסטוריה. אחריו: "עתיד: רק מודל" (רמה 4)
export const END_YEAR = 2060;    // ההרצה נעצרת כאן

// ----- המשתנים: טווח (clamp) ויחידה לתלמיד -----
export const VARS = {
  W:  { name: "זאבים", unit: "פרטים", min: 0, max: 150 },
  E:  { name: "אילים", unit: "אלפים", min: 0, max: 25 },
  Bi: { name: "ביזונים", unit: "מדד", min: 0, max: 100 },
  P:  { name: "דובים ופומות", unit: "מדד", min: 0, max: 100 },
  C:  { name: "קויוטים", unit: "מדד", min: 0, max: 100 },
  V:  { name: "ערבות בגדות", unit: "אחוזים", min: 0, max: 100 },
  B:  { name: "מושבות בונים", unit: "מושבות", min: 0, max: 20 },
  G:  { name: "מי תהום", unit: "מדד", min: 0.2, max: 1 },
};
export const VAR_KEYS = Object.keys(VARS);

// ----- הפרמטרים. כל מספר כאן הוא כיול -----
export const PARAMS = {
  // אילים (אלפים)
  rE: 0.30,    // כיול: קצב הגידול של האילים בלי מגבלות
  KE: 22,      // כיול: כושר הנשיאה של העמק, באלפי אילים, במזג אוויר ממוצע
  aW: 0.0505,  // כיול: אלפי אילים שזאב אחד טורף בשנה, כשיש הרבה אילים (במודל המשולב)
  hE: 4,       // כיול: מספר האילים (אלפים) שבו הזאבים טורפים חצי מהמקסימום
  aP: 0.0006,  // כיול: הטריפה של דובים ופומות (חלק מהאילים לכל נקודת מדד)
  // זאבים
  rW: 0.30,    // כיול: קצב הגידול של הזאבים
  cW: 7,       // כיול: כמה זאבים כל אלף אילים יכולים להאכיל
  Wmax: 120,   // כיול: מקסימום זאבים בעמק (טריטוריות)
  // רעייה בגדות
  phi: 0.35,   // כיול (המודל המשולב, באמצע): "נוף של פחד" – כמה הזאבים מרחיקים את האילים מהגדות (0 = בכלל לא)
  W50: 30,     // כיול: מספר הזאבים שבו חצי מהפחד כבר פועל
  beta: 0.007, // כיול: כמה ביזון (נקודת מדד) רועה בגדות, ביחס לאלף אילים
  // ערבות (אחוזים)
  gV: 0.52,    // כיול: קצב הגידול של הערבות
  b: 3.33,     // כיול: כמה הרעייה פוגעת בערבות
  kV: 30,      // כיול: כיסוי ערבות שבו הרעייה פוגעת בחצי מהעוצמה
  v0: 0.7,     // כיול: נבטים חדשים בכל שנה (אחוזים). בזכותם הערבות יכולות לחזור גם מכמעט 0
  // בונים (מושבות)
  rB: 0.30,    // כיול: קצב הגידול של מושבות הבונים
  KB: 10.7,    // כיול: מושבות בונים כשהגדות מכוסות ערבות לגמרי
  iB: 0.46,    // כיול: הגירה מבחוץ, מושבות בשנה
  Vmin: 22,    // כיול: מכמה אחוזי ערבות בונים מגיעים מבחוץ
  // מי תהום (0.2–1)
  u: 0.039,    // כיול: כמה הסכרים מעלים את מי התהום בשנה (עם הכי הרבה בונים). מי התהום עולים כשיש יותר מ-3.2 מושבות (20·d/(u+d))
  d: 0.0074,   // כיול: כמה מי התהום יורדים בשנה בלי בונים (הנהר חותר עמוק)
  Bmax: 20,    // מספר המושבות המקסימלי (סוף הטווח של B)
  // ביזונים, דובים ופומות, קויוטים (מדד)
  rBi: 0.10,   // כיול
  KBi0: 30,    // כיול: כושר הנשיאה של הביזונים כשהאילים בכושר הנשיאה שלהם
  KBiE: 50,    // כיול: כמה כושר הנשיאה של הביזונים עולה כשאין אילים
  rP: 0.06,    // כיול
  KP: 60,      // כיול
  rC: 0.30,    // כיול
  KC: 80,      // כיול
  q: 0.0020,   // כיול: כמה כל זאב מקטין את הקויוטים
  // בקרת טורפים (1914–1926): חלק שנהרג בכל שנה
  ctrlW: 0.25, // כיול: זאבים
  ctrlP: 0.10, // כיול: דובים ופומות
  // מזג אוויר אקראי (רמה 4)
  // סבב שיפורים 1 (4.12.2026, אודי ביקש לחזק את מזג האוויר): היה 0.30 ו-0.70, והנוסחה השתנתה (למטה)
  rainSpread: 0.40,  // כיול: הגורם של המשקעים על KE נע בין 0.82 ל-1.22
  harshChance: 0.15, // כיול: הסיכוי לחורף קשה בכל שנה
  harshKE: 0.60,     // כיול: KE בחורף קשה (חלק מהרגיל)
  // השלג משפיע גם על הזאבים (אודי אישר, 4.12.2026): בשלג עמוק האילים מתקשים לברוח, והזאבים ניזונים טוב יותר.
  // הגורם על כושר הנשיאה של הזאבים נע בין 0.67 ל-1.49 (exp של ±snowWolf/2), והממוצע של log שלו הוא 0.
  // 0.8 ולא יותר: מעל זה ההרצה האמצעית כבר זזה (הערבות ב-2060 יורדות), ולא רק הפיזור גדל
  snowWolf: 0.80,    // כיול
};

/** עוצמת הציד: חלק מהאילים שניצוד בכל שנה. 4 מצבים, לבורר ברמה 3 */
export const HUNT = [
  { key: 0, name: "אין", H: 0 },
  { key: 1, name: "נמוך", H: 0.02 },    // כיול
  { key: 2, name: "בינוני", H: 0.05 },  // כיול
  { key: 3, name: "גבוה", H: 0.20 },    // כיול: כמו הדילול של 1930–1968
];

/** שני המודלים של רמה 4. הם משנים רק את phi ואת aW */
export const MODELS = {
  fear:      { name: "מודל א׳: פחד",  phi: 0.70, aW: 0.049 }, // כיול
  predation: { name: "מודל ב׳: טריפה", phi: 0,    aW: 0.052 }, // כיול
};
/** ברמות 1–3: מודל משולב, באמצע בין שני המודלים (docs/calibration-yellowstone.md, סעיף 3) */
export const DEFAULT_MODEL = "combined";

/** טווח המחוונים של "הנחות המודל" (רמה 4). גם הבדיקה של 200 ההרצות האקראיות משתמשת בו */
export const PARAM_RANGES = {
  aW:  { min: 0.01, max: 0.06 },
  phi: { min: 0, max: 1 },
  gw:  { min: 0.25, max: 2.5 }, // קצב מי התהום: מכפיל את u ואת d יחד (1 = הכיול)
  rE:  { min: 0.15, max: 0.45 },
};

// ----- מצב ההתחלה ב-1900 -----
export const INITIAL = {
  W: 31, E: 4.4, Bi: 5, P: 50, C: 40, V: 77, B: 9.6, G: 1, // כיול: W, E, V, B בשיווי משקל (הרצה חופשית ארוכה)
  // ההגדרות שהתלמיד (או התרחיש) קובע. גם הן חלק מהמצב, כדי שכל שנה תהיה שלמה
  wolvesOn: true, beaversOn: true, hunt: 1, control: false,
};

// ----- רמות: אילו משתנים פעילים. השאר מוקפאים על ערך קבוע -----
export const LEVELS = {
  1: { name: "השרשרת", active: ["W", "E", "V"] },
  2: { name: "הבית", active: ["W", "E", "V", "B", "G"] },
  3: { name: "השכנים", active: VAR_KEYS },
  4: { name: "החוקר", active: VAR_KEYS },
};
/**
 * הערכים הקבועים של משתנים שלא פעילים ברמה.
 * הציד הוא לא משתנה אלא הגדרה: פקד הציד מופיע רק מרמה 3, אבל אירועי הציד של תרחיש
 * (הדילול של 1930–1968) פועלים בכל הרמות. בלי אירוע, הציד "נמוך" (INITIAL.hunt).
 */
export const FROZEN = { B: 10, G: 1, Bi: 20, P: 40, C: 50 }; // כיול. מי התהום ברמה 1: מלאים, כמו ב-1900

// =========================================================
// המחולל האקראי: mulberry32. אותו seed = אותה סדרה
// =========================================================
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** מזג אוויר ממוצע וקבוע: בלי אקראיות */
export const AVERAGE_WEATHER = { rain: 1, harsh: false, KEfactor: 1, Wfactor: 1 };

/**
 * מזג האוויר לכל שנה, מ-START_YEAR עד END_YEAR. seed = null: ממוצע וקבוע.
 * בכל שנה נלקחים בדיוק שני מספרים, בסדר קבוע, כך שההתערבויות של התלמיד לא משנות את מזג האוויר.
 */
export function weatherSeries(seed, p = PARAMS) {
  const out = {};
  const rnd = seed == null ? null : mulberry32(seed);
  // ההשפעה מאוזנת בכפל: שנה טובה מגדילה את KE פי x, ושנה רעה מקטינה אותו פי x (הממוצע של log KE הוא 0).
  // כך האקראיות מפזרת את ההרצות בלי להזיז את רובן לאותו כיוון.
  // בשנה רגילה KE קצת מעל הממוצע, כדי לאזן את החורפים הקשים
  const mildLog = -p.harshChance * Math.log(p.harshKE) / (1 - p.harshChance);
  for (let y = START_YEAR; y <= END_YEAR; y++) {
    if (!rnd) { out[y] = AVERAGE_WEATHER; continue; }
    const u1 = rnd(), u2 = rnd();
    const rain = 1 + p.rainSpread * (u1 - 0.5);
    const harsh = u2 < p.harshChance; // u2 הוא גם עומק השלג: ככל שהוא קטן יותר, השלג עמוק יותר
    // שנה גשומה (rain > 1) מגדילה את KE, שנה יבשה מקטינה
    const lg = (rain - 1) + (harsh ? Math.log(p.harshKE) : mildLog);
    // שלג עמוק (u2 קטן) טוב לזאבים, שלג רדוד (u2 גדול) פחות
    out[y] = { rain, harsh, KEfactor: Math.exp(lg), Wfactor: Math.exp(p.snowWolf * (0.5 - u2)) };
  }
  return out;
}

// =========================================================
// צעד אחד: מצב בשנה t ← מצב בשנה t+1
// =========================================================
const clamp = (v, k) => Math.min(VARS[k].max, Math.max(VARS[k].min, v));
const safeDiv = (a, b) => a / Math.max(b, 1e-9); // הגנה מחלוקה באפס

/** הפרמטרים של מודל: "fear", "predation" או "combined" (באמצע), ועוד שינויים */
export function paramsFor(model = DEFAULT_MODEL, overrides = {}) {
  const p = { ...PARAMS };
  // "combined": הערכים של PARAMS (phi ו-aW באמצע בין שני המודלים, ראו הבדיקה בעמוד הבדיקה)
  if (MODELS[model]) {
    p.phi = MODELS[model].phi;
    p.aW = MODELS[model].aW;
  }
  const { gw, ...o } = overrides;
  Object.assign(p, o);
  // קצב מי התהום: u ו-d זזים יחד באותו יחס
  if (gw != null) { p.u *= gw; p.d *= gw; }
  return p;
}

/** לחץ הרעייה בגדות: אילים (פחות כשיש פחד מזאבים) ועוד ביזונים */
export function grazing(s, p) {
  return s.E * (1 - p.phi * safeDiv(s.W, s.W + p.W50)) + p.beta * s.Bi;
}

/**
 * צעד של שנה אחת. s: המצב, p: הפרמטרים, w: מזג האוויר של השנה, level: הרמה.
 * מחזיר מצב חדש (לא משנה את s). kills: אלפי האילים שהזאבים טרפו השנה (לעורבים בציור).
 */
export function step(s, p, w = AVERAGE_WEATHER, level = 4) {
  const act = new Set(LEVELS[level].active);
  const H = HUNT[s.hunt].H;

  const KE = p.KE * w.KEfactor;
  const kills = p.aW * s.W * safeDiv(s.E, s.E + p.hE);
  const E = s.E + p.rE * s.E * (1 - safeDiv(s.E, KE)) - kills - p.aP * s.P * s.E - H * s.E;

  // כושר הנשיאה של הזאבים תלוי באילים, ובשנה של שלג עמוק הוא גדול יותר (Wfactor)
  let W = s.W + p.rW * s.W * (1 - safeDiv(s.W, Math.min(p.cW * s.E * w.Wfactor, p.Wmax)));
  if (s.control === "all") W -= p.ctrlW * s.W;
  if (!s.wolvesOn) W = 0;

  const Brip = grazing(s, p);
  const Vcap = 100 * s.G;
  let V = s.V + p.gV * s.V * (1 - safeDiv(s.V, Vcap)) - p.b * Brip * safeDiv(s.V, s.V + p.kV) + p.v0;
  V = Math.min(V, Vcap); // התקרה: ערבות לא גדלות מעל מה שמי התהום מאפשרים

  let B = s.B + p.rB * s.B * (1 - safeDiv(s.B, p.KB * s.V / 100)) + (s.V > p.Vmin ? p.iB : 0);
  if (!s.beaversOn) B = 0;

  const G = s.G + p.u * s.B / p.Bmax - p.d * (1 - s.B / p.Bmax);

  const KBi = p.KBi0 + p.KBiE * (1 - safeDiv(s.E, p.KE));
  const Bi = s.Bi + p.rBi * s.Bi * (1 - safeDiv(s.Bi, KBi));
  let P = s.P + p.rP * s.P * (1 - safeDiv(s.P, p.KP));
  if (s.control) P -= p.ctrlP * s.P;
  const C = s.C + p.rC * s.C * (1 - safeDiv(s.C, p.KC)) - p.q * s.W * s.C;

  const next = { ...s, kills };
  const raw = { W, E, Bi, P, C, V, B, G };
  for (const k of VAR_KEYS) {
    next[k] = act.has(k) ? clamp(raw[k], k) : FROZEN[k];
  }
  // ערבות אף פעם מעל 100·G, גם אחרי שמי התהום ירדו השנה
  next.V = Math.min(next.V, 100 * next.G);
  return next;
}

// =========================================================
// אירועים: { year, type, value }. ההתערבויות של התלמיד והתרחישים נשמרים כך
//   wolves   true/false   מתג "זאבים בפארק". true מחזיר 14 זאבים, false מסיר את כולם
//   release  מספר         שחרור זאבים (מדליק את המתג)
//   beavers  true/false   מתג "בונים"
//   beaverRelease מספר    השבת מושבות בונים (מוסיף מושבות, אם הבונים פעילים ברמה)
//   hunt     0–3          עוצמת הציד
//   control  true/"P"/false  מבצע השמדה של טורפים: true = זאבים, דובים ופומות. "P" = רק דובים ופומות
// אירוע בשנה t משנה את המצב של שנה t (רואים אותו מיד), ואחריו מחושב הצעד ל-t+1.
// =========================================================
export const WOLVES_ON = 14; // כמו ב-1995

/** מחיל אירוע על מצב. מחזיר מצב חדש. אירוע של משתנה שמוקפא ברמה הזו לא משפיע */
export function applyEvent(s, ev, level = 4) {
  const act = new Set(LEVELS[level].active);
  const n = { ...s };
  switch (ev.type) {
    case "wolves":
      if (ev.value && !s.wolvesOn) { n.wolvesOn = true; n.W = clamp(s.W + WOLVES_ON, "W"); }
      if (!ev.value) { n.wolvesOn = false; n.W = 0; }
      break;
    case "release":
      n.wolvesOn = true; n.W = clamp(s.W + ev.value, "W");
      break;
    case "beavers":
      if (!act.has("B")) break;
      n.beaversOn = !!ev.value;
      if (!ev.value) n.B = 0;
      break;
    case "beaverRelease":
      if (!act.has("B")) break;
      n.beaversOn = true; n.B = clamp(s.B + ev.value, "B");
      break;
    case "hunt":
      n.hunt = ev.value; // בכל הרמות (ראו FROZEN)
      break;
    case "control":
      n.control = ev.value === true ? "all" : ev.value === "P" ? "P" : false;
      break;
    default:
      console.warn("model.js: אירוע לא מוכר", ev);
  }
  return n;
}

/**
 * הרצה מלאה.
 *   level   1–4
 *   model   "combined" (ברירת המחדל), "fear" או "predation"
 *   params  שינויים בפרמטרים (לוח "הנחות המודל")
 *   events  רשימת אירועים { year, type, value }
 *   seed    מספר: מזג אוויר אקראי. null: ממוצע וקבוע
 *   endYear השנה האחרונה (ברירת מחדל END_YEAR)
 * מחזיר { states: [ {year, ...} ], error }. states[0] הוא 1900.
 * NaN עוצר את ההרצה, עם הודעה בקונסול ו-error.
 */
export function simulate({ level = 4, model = DEFAULT_MODEL, params = {}, events = [], seed = null, endYear = END_YEAR } = {}) {
  const p = paramsFor(model, params);
  const weather = weatherSeries(seed, p);
  const byYear = new Map();
  for (const ev of events) {
    if (!byYear.has(ev.year)) byYear.set(ev.year, []);
    byYear.get(ev.year).push(ev);
  }
  // מצב ההתחלה, עם המשתנים המוקפאים של הרמה
  let s = { ...INITIAL, kills: 0 };
  const act = new Set(LEVELS[level].active);
  for (const k of VAR_KEYS) if (!act.has(k)) s[k] = FROZEN[k];

  const states = [];
  for (let y = START_YEAR; y <= endYear; y++) {
    if (y > START_YEAR) s = step(s, p, weather[y - 1], level);
    for (const ev of byYear.get(y) || []) s = applyEvent(s, ev, level);
    const bad = VAR_KEYS.find((k) => !Number.isFinite(s[k]));
    if (bad) {
      const error = `model.js: ${bad} אינו מספר בשנה ${y}. ההרצה נעצרה`;
      console.error(error);
      return { states, error };
    }
    states.push({ year: y, ...s, weather: weather[y] });
  }
  return { states, error: null };
}

/** המצב בשנה מסוימת מתוך הרצה */
export const at = (run, year) => run.states[year - START_YEAR];

// =========================================================
// ערכים לתלמיד ומשתנים נגזרים לציור
// =========================================================
/** המספרים שהתלמיד רואה. מי התהום: 100·G (על סקאלה 0–100), כך שהתקרה של הערבות היא אותו מספר */
export function display(s) {
  return {
    W: Math.round(s.W),
    E: Math.round(s.E * 10) / 10,
    Bi: Math.round(s.Bi), P: Math.round(s.P), C: Math.round(s.C),
    V: Math.round(s.V),
    B: Math.round(s.B),
    G: Math.round(s.G * 100),
  };
}

/** משתנים נגזרים לציור בלבד (0–100): ציפורי שיר, עורבים סביב פגרים, יציבות הגדות */
export function derived(s, p = PARAMS) {
  return {
    songbirds: Math.round(s.V),
    ravens: Math.round(Math.min(100, (s.kills || 0) / 2 * 100)), // 2,000 אילים שנטרפו = 100
    banks: Math.round(0.7 * s.V + 0.3 * (s.B / p.Bmax) * 100),
  };
}

// =========================================================
// תרחישים. הכרטיסים: עובדה, בלי פרשנות (עד שני משפטים)
// =========================================================
const HISTORY_EVENTS = [
  { year: 1914, type: "control", value: true, card: "מתחיל מבצע השמדה של טורפים, גם בתוך הפארק." },
  { year: 1926, type: "wolves", value: false, card: "הזאבים האחרונים בפארק נהרגים." },
  { year: 1927, type: "control", value: false },
  { year: 1930, type: "hunt", value: 3, card: "רשות הפארק מדללת את האילים בעצמה." },
  { year: 1968, type: "hunt", value: 1, card: "הדילול נפסק." },
  { year: 1976, type: "hunt", value: 2, card: "חוזר ציד מחוץ לגבולות הפארק." },
  { year: 1995, type: "release", value: 14, card: "41 זאבים משוחררים בפארק, ב-1995 עד 1997." },
  { year: 1996, type: "release", value: 17 },
  { year: 1997, type: "release", value: 10 },
];
/** תוכנית השבת הבונים בתרחיש "זאבים ובונים מושבים": כמה מושבות בכל שנה, ובאילו שנים */
export const BEAVER_PROGRAM = { from: 1996, to: 2025, perYear: 4 }; // כיול
function beaverProgram() {
  const out = [];
  for (let y = BEAVER_PROGRAM.from; y <= BEAVER_PROGRAM.to; y++)
    out.push({ year: y, type: "beaverRelease", value: BEAVER_PROGRAM.perYear });
  return out;
}
const copy = (list) => list.map((e) => ({ ...e }));
const without = (list, pred) => copy(list).filter((e) => !pred(e));

export const SCENARIOS = {
  free: { name: "חקירה חופשית", events: [] },
  history: { name: "ההיסטוריה", events: copy(HISTORY_EVENTS), endYear: HISTORY_END },
  noBeavers: {
    name: "זאבים בלי בונים", // עמק שאין בו בונים בכלל, מ-1900. הזאבים נעלמים וחוזרים כמו בהיסטוריה
    events: [{ year: START_YEAR, type: "beavers", value: false }, ...copy(HISTORY_EVENTS)],
  },
  restored: {
    // השוואה: הזאבים חוזרים, ובנוסף משיבים בונים. תוכנית השבה, לא אירוע היסטורי בתוך הפארק
    name: "זאבים ובונים מושבים",
    events: [...copy(HISTORY_EVENTS), ...beaverProgram()],
  },
  noHunt: {
    name: "בלי ציד",
    events: [...without(HISTORY_EVENTS, (e) => e.type === "hunt"), { year: 1900, type: "hunt", value: 0 }],
  },
  wolvesStay: {
    name: "הזאבים מעולם לא נעלמו", // הדובים והפומות עדיין מופחתים, רק הזאבים לא
    events: [
      ...without(HISTORY_EVENTS, (e) => e.type === "wolves" || e.type === "release" || e.type === "control"),
      { year: 1914, type: "control", value: "P" },
      { year: 1927, type: "control", value: false },
    ],
  },
  early: {
    name: "השבה מוקדמת (1970)",
    events: [
      ...without(HISTORY_EVENTS, (e) => e.type === "release"),
      { year: 1970, type: "release", value: 14 },
      { year: 1971, type: "release", value: 17 },
      { year: 1972, type: "release", value: 10 },
    ],
  },
};

// =========================================================
// ספירות אמיתיות (נספח במסמך המשימה). ספירות חורף מהאוויר של העדר הצפוני, לא גודל מדויק.
// בשלב 5 נוספו רק ספירות שכתובות במפורש בטקסט של המקורות. לא קראנו ערכים מגרפים,
// ולא השלמנו נקודות בהערכה. שנה בלי מקור לא מופיעה.
// =========================================================
const YS24 = "MacNulty et al., Yellowstone Science 24(1)";
const NPS_ELK = "NPS, Elk (nps.gov/yell/learn/nature/elk.htm)";
export const REAL_COUNTS = [
  { year: 1968, count: 3172, note: "הנמוכה ביותר. מחושב: 3,915 פחות 743", source: YS24 },
  { year: 1987, count: 17007, source: YS24 },
  { year: 1988, count: 18913, source: YS24 },
  { year: 1994, count: 19045, note: "ינואר 1994, השיא שנספר", source: YS24 },
  { year: 1995, count: 17000, approx: true, note: "כ-17,000", source: NPS_ELK },
  { year: 2003, count: 10000, below: true, note: "פחות מ-10,000", source: NPS_ELK },
  { year: 2010, count: 6070, source: NPS_ELK },
  { year: 2013, count: 3915, source: YS24 },
  { year: 2018, count: 7579, source: "NPS, הודעה לעיתונות 2019" },
  { year: 2019, count: 5800, source: "NPS, הודעה לעיתונות 2019" },
  { year: 2022, count: 6673, source: NPS_ELK },
];
