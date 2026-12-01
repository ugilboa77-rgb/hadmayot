// =========================================================
// icons.js – סמלים קטנים (SVG)
// הסמלים מוסתרים מקוראי מסך. לכפתור עם סמל צריך להיות גם שם:
// טקסט גלוי, או aria-label.
// =========================================================

const line = (d) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;

const paths = {
  expand: line("M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"),
  shrink: line("M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"),
  reset: line("M4 4v5h5M4.6 9A8 8 0 1 1 4 13"),
  copy: line("M9 9h11v11H9zM6 15H4V4h11v2"),
  trash: line("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"),
};

/** מחזיר SVG של סמל לפי שם */
export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths[name] || ""}</svg>`;
}
