// =========================================================
// model.js – המודל של השוואת תחנות הכוח
// פונקציות טהורות בלבד: בלי DOM, בלי אקראיות ובלי זמן.
// אותן הגדרות נותנות תמיד אותה תוצאה.
//
// כל המספרים כאן הם כיול. ההסבר, החישוב והמקורות: docs/calibration-stations.md
// אחרי כל שינוי מריצים את tools/test-stations.html
// =========================================================

// ===== מסך 1: "מתי?" – כמה מהיכולת של כל תחנה (0–100) =====

// כיול: רוח. בסערה עוצרים את הטורבינה כדי שלא תישבר.
// בריזה 30 גבוה מהמציאות, כדי שההבדל ייראה (כתוב בהערות למורה).
export const WIND = { calm: 0, breeze: 30, strong: 100, storm: 0 };

// כיול: מים. השער קובע כמה מהמים זורמים, והעונה קובעת כמה מים יש במאגר.
export const GATE = { closed: 0, half: 0.5, open: 1 };
export const SEASON_WATER = { winter: 100, summer: 50 };   // קיץ יבש: חצי מהחורף

// כיול: קיטור. המבער קובע כמה דלק שורפים. בלי דלק אין חשמל ואין עשן.
export const BURNER = { off: 0, low: 50, high: 100 };
export const SMOKE = { off: 0, low: 1, high: 2 };           // 0 אין · 1 מעט · 2 הרבה

// כל האפשרויות של כל פקד (גם לבדיקות). daytime לא משפיע על כלום.
export const OPTIONS = {
  wind: ["calm", "breeze", "strong", "storm"],
  season: ["winter", "summer"],
  fuel: ["yes", "empty"],
  daytime: ["day", "night"],
  gate: ["closed", "half", "open"],
  burner: ["off", "low", "high"],
};

// ברירת המחדל, וגם אחרי איפוס
export const WHEN_START = { wind: "breeze", season: "winter", fuel: "yes", daytime: "day", gate: "half", burner: "low" };

/** מסך 1: החשמל של כל תחנה (0–100) והעשן (0–2). יום או לילה לא משנים דבר */
export function whenOutputs({ wind, season, fuel, gate, burner }) {
  const hasFuel = fuel === "yes";
  return {
    wind: WIND[wind],
    hydro: GATE[gate] * SEASON_WATER[season],
    steam: hasFuel ? BURNER[burner] : 0,
    smoke: hasFuel ? SMOKE[burner] : 0,
  };
}

// ===== מסך 2: "איפה?" – הגודל האמיתי והמחיר =====

// כיול: עוגנים אמיתיים (המקורות ב-docs/calibration-stations.md)
export const ANCHORS = {
  hoursPerYear: 8760,
  homeKWhPerYear: 8000,     // משק בית בישראל: 36% מ-64.5 מיליארד קוט"ש (הלמ"ס 2023) חלקי כ-2.92 מיליון משקי בית ≈ 7,950
  steam: { mw: 575, cf: 0.488 },            // יחידה אחת באורות רבין; מקדם ניצול של יחידות קיטור בפחם (EIA 2025)
  wind: { turbines: 20, mwEach: 5, cf: 0.338 }, // חוות רוח: 20 טורבינות של 5 מגה-ואט; מקדם ניצול של רוח (EIA 2025)
  hydro: { mw: 36, cf: 0.344 },             // הממוצע של תחנה הידרואלקטרית בארה"ב (ORNL 2026); מקדם ניצול (EIA 2025)
};

/** חשמל בפועל לאורך שנה, במספר בתים, מעוגל לשתי ספרות משמעותיות */
export function roundHomes(n) {
  if (n <= 0) return 0;
  const p = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
}
const yearlyHomes = (mw, cf) => (mw * cf * ANCHORS.hoursPerYear * 1000) / ANCHORS.homeKWhPerYear;
export const STATION_HOMES = {
  steam: yearlyHomes(ANCHORS.steam.mw, ANCHORS.steam.cf),
  wind: yearlyHomes(ANCHORS.wind.turbines * ANCHORS.wind.mwEach, ANCHORS.wind.cf),
  hydro: yearlyHomes(ANCHORS.hydro.mw, ANCHORS.hydro.cf),
};

export const STATIONS = ["wind", "hydro", "steam"];

// המקומות על המפה ומה יש בכל אחד. כל הכללים למטה נקבעים רק מהתכונות האלה.
//   wind: עוצמת הרוח 0 חלשה · 0.5 בינונית · 1 חזקה
//   river: נהר עם הפרש גובה   sea: מי ים לקירור ודלק באונייה
//   flyway: נתיב נדידה של ציפורים   fishRun: דגים שנודדים בנהר
//   floods: מאגר יציף כפר ושדות   homes: בתים קרובים   toCity: הרוח נושבת מהמקום לעיר
export const SITES = {
  ridge:  { wind: 1,   river: false, sea: false, flyway: false, fishRun: false, floods: false, homes: false, toCity: false },
  flyway: { wind: 1,   river: false, sea: false, flyway: true,  fishRun: false, floods: false, homes: false, toCity: false },
  hill:   { wind: 0.5, river: false, sea: false, flyway: false, fishRun: false, floods: false, homes: true,  toCity: false },
  canyon: { wind: 0,   river: true,  sea: false, flyway: false, fishRun: false, floods: false, homes: false, toCity: false },
  valley: { wind: 0,   river: true,  sea: false, flyway: false, fishRun: true,  floods: true,  homes: true,  toCity: false },
  coast:  { wind: 0,   river: false, sea: true,  flyway: false, fishRun: false, floods: false, homes: false, toCity: true },
  plain:  { wind: 0,   river: false, sea: false, flyway: false, fishRun: false, floods: false, homes: false, toCity: false },
};
export const SITE_KEYS = Object.keys(SITES);

// רמות המחיר
export const NONE = 0, LITTLE = 1, MUCH = 2;

// הכללים. כל כלל מקבל את המקום ומחזיר רמה. הנימוק והמקור של כל כלל במסמך הכיול.
export const RULES = {
  wind: {
    works: (s) => s.wind > 0,                       // צריך רוח בינונית או חזקה
    output: (s) => s.wind,                          // רוח בינונית: חצי מהחשמל
    air: () => NONE,
    animals: (s) => (s.flyway ? MUCH : LITTLE),     // ציפורים ועטלפים נפגעים מהלהבים; על נתיב נדידה הרבה יותר
    land: () => MUCH,                               // חוות רוח מתפרסת על שטח גדול ונראית מרחוק
    noise: (s) => (s.homes ? MUCH : NONE),          // רעש הלהבים ליד בתים קרובים
  },
  hydro: {
    works: (s) => s.river,                          // צריך נהר עם הפרש גובה
    output: () => 1,
    air: () => NONE,
    animals: (s) => (s.fishRun ? MUCH : LITTLE),    // הסכר חוסם דגים; טורבינות פוגעות בדגים
    land: (s) => (s.floods ? MUCH : LITTLE),        // המאגר מכסה שטח; בעמק הוא מציף כפר ושדות
    noise: () => NONE,
  },
  steam: {
    works: (s) => s.sea,                            // צריך מי קירור ודלק שמגיע באונייה
    output: () => 1,
    air: (s) => (s.toCity ? MUCH : LITTLE),         // העשן נסחף ברוח
    animals: () => LITTLE,                          // מי הקירור: דגים ויצורים קטנים נשאבים ונפגעים
    land: () => LITTLE,                             // שטח תעשייה ליד הנמל
    noise: () => NONE,
  },
};

/** מסך 2: התוצאה של תחנה במקום. אם התחנה לא עובדת שם, אין חשמל, והמחירים null */
export function whereResult({ station, site }) {
  const s = SITES[site];
  const r = RULES[station];
  if (!s || !r) return null;
  if (!r.works(s)) return { works: false, homes: 0, air: null, animals: null, land: null, noise: null };
  return {
    works: true,
    homes: roundHomes(STATION_HOMES[station] * r.output(s)),
    air: r.air(s),
    animals: r.animals(s),
    land: r.land(s),
    noise: r.noise(s),
  };
}

// הטבלה הצפויה במסמך הכיול (docs/calibration-stations.md). הבדיקות משוות אליה.
// [עובדת, בתים, זיהום אוויר, בעלי חיים, שטח ונוף, רעש]
export const EXPECTED_WHERE = {
  wind: {
    ridge:  [true, 37000, 0, 1, 2, 0],
    flyway: [true, 37000, 0, 2, 2, 0],
    hill:   [true, 19000, 0, 1, 2, 2],
    canyon: [false], valley: [false], coast: [false], plain: [false],
  },
  hydro: {
    canyon: [true, 14000, 0, 1, 1, 0],
    valley: [true, 14000, 0, 2, 2, 0],
    ridge: [false], flyway: [false], hill: [false], coast: [false], plain: [false],
  },
  steam: {
    coast: [true, 310000, 2, 1, 1, 0],
    ridge: [false], flyway: [false], hill: [false], canyon: [false], valley: [false], plain: [false],
  },
};
