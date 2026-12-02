// =========================================================
// objects.js – החפצים על המגש: המודל והציור
//
// הכיול אושר על ידי אודי ב-2.12.2026: docs/calibration-pressure.md, סעיף 3.
// r = הלחץ שבו החפץ נסגר ÷ הלחץ בחוץ.
// הנפח הוא חלק מהנפח ברגע הסגירה (1 = אותו נפח).
// בציור, השטח יחסי לנפח (החלטה 4): קנה המידה הוא שורש הנפח.
// =========================================================

export const BAG_MAX = 1.5;       // שקית חטיף: מתוחה ב-150%, ולא גדלה יותר
export const BALLOON_BURST = 2;   // בלון: מתפוצץ כשהנפח מוכפל
export const MARSH_PART = 0.1;    // מרשמלו: עשירית מהשינוי של בלון
const SAME = 0.02;                // שינוי קטן מזה נחשב "לא השתנה" בהודעות לקורא מסך
export const CREASE_BELOW = 0.85; // שקית ובקבוק מתקמטים רק מתחת לנפח הזה. מעליו הם רק קטנים מעט

// sealed: true אם יש בו אוויר כלוא שהגודל שלו תלוי בגובה הסגירה
export const OBJECTS = [
  { key: "bag", name: "שקית חטיף סגורה", sealed: true },
  { key: "balloon", name: "בלון מנופח", sealed: true },
  { key: "marsh", name: "מרשמלו", sealed: true },
  { key: "bottle", name: "בקבוק פלסטיק סגור", sealed: true },
  { key: "open", name: "בקבוק פלסטיק פתוח", sealed: false },
  { key: "jar", name: "צנצנת זכוכית סגורה", sealed: true },
  { key: "water", name: "שקית סגורה מלאה מים", sealed: true },
  { key: "stone", name: "אבן", sealed: false },
];
export const objectByKey = Object.fromEntries(OBJECTS.map((o) => [o.key, o]));

/**
 * הנפח של חפץ, כשהיחס בין הלחץ בסגירה ללחץ בחוץ הוא r.
 * מחזיר null לבלון שהתפוצץ (הבלון מתפוצץ כש-r מגיע ל-2).
 */
export function volume(key, r) {
  switch (key) {
    case "bag": return Math.min(r, BAG_MAX);
    case "balloon": return r >= BALLOON_BURST ? null : r;
    case "marsh": return 1 + MARSH_PART * (r - 1);
    case "bottle": return r >= 1 ? 1 : r; // לא נמתח בעלייה, מתמעך בירידה
    default: return 1; // בקבוק פתוח, צנצנת, שקית מים, אבן
  }
}

/** תיאור קצר של מה שרואים, לקורא מסך. מה קורה, לא למה */
export function describe(key, v) {
  if (v === null) return "התפוצץ";
  if (key === "bag" && v >= BAG_MAX - 1e-9) return "גדלה ונמתחה עד הסוף";
  if (Math.abs(v - 1) < SAME) return "הגודל לא השתנה";
  if (v > 1) return "הגודל גדל";
  return v >= CREASE_BELOW ? "הגודל קטן מעט" : "הגודל קטן";
}

// ----- הציור. כל חפץ עומד על הנקודה 0,0, ובגודל הרגיל גובהו כ-60 -----
const SHAPES = {
  bag: `
    <path class="ob-bag-body" d="M-21 -52Q-25 -29 -21 -6H21Q25 -29 21 -52Z"/>
    <path class="ob-bag-seal" d="M-22 -58H22V-52H-22ZM-22 -6H22V0H-22Z"/>
    <rect class="ob-bag-label" x="-13" y="-37" width="26" height="13" rx="3"/>
    <path class="ob-crease" d="M-15 -46L-7 -41M11 -48L5 -40M-13 -16L-4 -21M15 -14L7 -18"/>
    <path class="ob-shine" d="M-15 -45Q-18 -30 -15 -14"/>`,
  balloon: `
    <g class="ob-whole">
      <path class="ob-string" d="M0 -10Q-4 -5 0 0"/>
      <path class="ob-balloon" d="M-4 -8L0 -13L4 -8Z"/>
      <path class="ob-balloon" d="M0 -60C14 -60 21 -48 21 -36C21 -22 10 -12 0 -12C-10 -12 -21 -22 -21 -36C-21 -48 -14 -60 0 -60Z"/>
      <path class="ob-balloon-shine" d="M-12 -44Q-10 -52 -4 -54"/>
    </g>
    <g class="ob-burst">
      <path class="ob-balloon" d="M-20 0L-15 -8L-8 -5L-7 0ZM2 0L5 -10L13 -6L14 0ZM-5 -1L-2 -6L2 -4Z"/>
    </g>`,
  marsh: `
    <path class="ob-marsh" d="M-17 -34A17 6 0 0 1 17 -34V-6A17 6 0 0 1 -17 -6Z"/>
    <ellipse class="ob-marsh-top" cx="0" cy="-34" rx="17" ry="6"/>`,
  bottle: `
    <g class="ob-squash">
      <path class="ob-bottle" d="M-14 -40Q-14 -46 -6 -50V-56H6V-50Q14 -46 14 -40V-4Q14 0 10 0H-10Q-14 0 -14 -4Z"/>
      <path class="ob-bottle-band" d="M-14 -26H14M-14 -16H14"/>
      <path class="ob-crease" d="M-9 -38L-3 -33L-9 -28M9 -12L3 -7L9 -2M-8 -14L-2 -10"/>
    </g>
    <rect class="ob-cap" x="-7.5" y="-63" width="15" height="8" rx="2"/>`,
  open: `
    <path class="ob-bottle" d="M-14 -40Q-14 -46 -6 -50V-56H6V-50Q14 -46 14 -40V-4Q14 0 10 0H-10Q-14 0 -14 -4Z"/>
    <path class="ob-bottle-band" d="M-14 -26H14M-14 -16H14"/>
    <ellipse class="ob-hole" cx="0" cy="-56" rx="6" ry="2.2"/>`,
  jar: `
    <rect class="ob-jar" x="-18" y="-44" width="36" height="44" rx="7"/>
    <rect class="ob-lid" x="-16" y="-52" width="32" height="9" rx="2"/>
    <path class="ob-glass-shine" d="M-11 -36V-10"/>`,
  water: `
    <path class="ob-water-bag" d="M-19 -48H19V-4Q19 0 15 0H-15Q-19 0 -19 -4Z"/>
    <path class="ob-water" d="M-17 -40Q-13 -43 -9 -40T-1 -40T7 -40T17 -40V-5Q17 -2 14 -2H-14Q-17 -2 -17 -5Z"/>
    <path class="ob-zip" d="M-19 -44H19"/>`,
  stone: `
    <path class="ob-stone" d="M-21 0L-23 -10L-14 -22L2 -26L16 -20L22 -8L18 0Z"/>
    <path class="ob-stone-mark" d="M-9 -15L-2 -18M6 -11L11 -9"/>`,
};

export const shape = (key) => SHAPES[key];

/** סמל קטן לכפתור הבחירה */
export const iconSvg = (key) =>
  `<svg class="ob-icon" viewBox="-28 -66 56 68" aria-hidden="true" focusable="false"><g class="ob ob-${key} is-plain">${SHAPES[key]}</g></svg>`;
