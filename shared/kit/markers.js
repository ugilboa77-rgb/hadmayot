// =========================================================
// markers.js – הסימנים של הסדרות בגרף ובטבלה
// לכל סדרה יש צבע קבוע וגם צורה קבועה, לפי המקום שלה ברשימה.
// כך אפשר להבדיל ביניהן גם בלי לראות צבעים. יש עד 9 סדרות.
// הצבעים עצמם נמצאים ב-tokens.css (‎--series-1 עד ‎--series-9).
// =========================================================

// כל צורה מצוירת סביב הנקודה 0,0. ‏open = צורה בלי מילוי
const SHAPES = [
  { name: "עיגול", d: "M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z" },
  { name: "ריבוע", d: "M-5.5 -5.5h11v11h-11z" },
  { name: "משולש", d: "M0 -7L7 5.5H-7z" },
  { name: "מעוין", d: "M0 -8L7 0L0 8L-7 0z" },
  { name: "פלוס", d: "M0 -6.5V6.5M-6.5 0H6.5", open: true },
  { name: "איקס", d: "M-5 -5L5 5M5 -5L-5 5", open: true },
  { name: "משולש הפוך", d: "M0 7L7 -5.5H-7z" },
  { name: "טבעת", d: "M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z", open: true },
  { name: "כוכב", d: "M0 -8L2 -2.8L7.6 -2.5L3.3 1.1L4.7 6.5L0 3.5L-4.7 6.5L-3.3 1.1L-7.6 -2.5L-2 -2.8z" },
];

export const MAX_SERIES = SHAPES.length;

/** הסימן כחלק מ-SVG, בנקודה x,y. השוליים הלבנים מפרידים בין סימנים קרובים */
export function markerShape(index, x = 0, y = 0) {
  const { d, open } = SHAPES[index];
  const color = `var(--series-${index + 1})`;
  const halo = `<path d="${d}" fill="none" stroke="#fff" stroke-width="${open ? 6.5 : 4}"/>`;
  const mark = open
    ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="3"/>`
    : `<path d="${d}" fill="${color}"/>`;
  return `<g class="marker-shape" transform="translate(${x} ${y})">${halo}${mark}</g>`;
}

/** הסימן כתמונה קטנה, לטבלה ולמקרא. ‏named = להקריא את שם הצורה בקורא מסך */
export function markerIcon(index, { named = false } = {}) {
  const a11y = named ? `role="img" aria-label="${SHAPES[index].name}"` : 'aria-hidden="true"';
  return `<svg class="marker" viewBox="-10 -10 20 20" ${a11y} focusable="false">${markerShape(index)}</svg>`;
}
