// =========================================================
// chart.js – גרף נקודות של המדידות
//   const chart = createChart(host, {
//     x: [                                       // ציר אחד, או רשימה של כמה
//       { key: "speed", label: "מהירות סיבוב", name: "מהירות", max: 10, step: 2 },
//       { key: "magnet", label: "חוזק המגנט",
//         categories: [["weak", "חלש"], ["mid", "בינוני"], ["strong", "חזק"]] },
//     ],
//     y: { key: "value", label: "מד חשמל", max: 100, step: 20 },
//     series: ["מגנט חלש, 10 ליפופים", …],     // עד 9, בסדר קבוע
//     seriesOf: (row) => 0,                     // המקום ברשימת series
//   });
//   chart.draw(rows)
//
// אפשרויות נוספות לציר מספרי (בשביל ציר שמתחיל במספר שלילי, או ביחידות):
//   min    – תחילת הציר (ברירת המחדל 0). המספרים על הציר הם כפולות של step
//   ticks  – רשימה של [ערך, טקסט] במקום step. הערך במונחים של הציר
//   format – פונקציה שמקבלת ערך ומחזירה טקסט: למספרים על הציר ולפרטים של נקודה
//   chart.setAxes({ x, y })  מחליף את ההגדרות של הצירים (למשל ביחידה אחרת),
//                            בלי להזיז את הנקודות. המפתחות (key) נשארים אותו דבר
//   chart.setCurve(points)   עקומה דקה מתחת לנקודות: רשימה של [x, y], או null
//
// כשיש כמה צירים, מעל הגרף מופיע הבורר "ציר אופקי". name הוא השם
// הקצר בבורר (בלעדיו מופיע label). ציר עם categories מציג קטגוריות,
// משמאל לימין לפי הסדר ברשימה. הצבעים והסימנים לא משתנים.
//
// בכוונה אין קו בין הנקודות: התלמידים מגלים את הקשר בעצמם.
// נגיעה, עכבר או מקשי החצים בוחרים נקודה, והפרטים שלה מופיעים
// מתחת לגרף. אותם מספרים נמצאים גם בטבלה.
// =========================================================

import { markerIcon, markerShape, MAX_SERIES } from "./markers.js";
import { createSegmented } from "./segmented.js";

const PAD = { top: 14, right: 16, bottom: 54, left: 66 };
const HEIGHT = 320;
const REACH = 32; // כמה קרוב לנקודה צריך להיות כדי לבחור אותה (פיקסלים)

export function createChart(host, { x, y, series, seriesOf }) {
  let axes = [x].flat();
  let axis = axes[0];
  if (series.length > MAX_SERIES) throw new Error(`אפשר עד ${MAX_SERIES} סדרות בגרף`);

  host.classList.add("chart");
  host.innerHTML = `
    <div class="chart-plot"><svg class="chart-svg" role="img"></svg></div>
    <p class="chart-readout" role="status"></p>
    <ul class="chart-legend" aria-label="מקרא"></ul>`;
  if (axes.length > 1) {
    const picker = document.createElement("div");
    picker.className = "chart-axis-picker";
    host.prepend(picker);
    createSegmented(picker, {
      label: "ציר אופקי",
      options: axes.map((a) => [a.key, a.name ?? a.label]),
      value: axis.key,
      onChange: (key) => {
        axis = axes.find((a) => a.key === key);
        draw(rows);
      },
    });
  }
  const plot = host.querySelector(".chart-plot");
  const svg = host.querySelector("svg");
  const legend = host.querySelector(".chart-legend");
  const readout = host.querySelector(".chart-readout");

  let rows = [];
  let curve = null; // עקומת מודל, אם יש
  let spots = []; // מקומות בגרף. מדידות שנמצאות בדיוק באותו מקום מקובצות יחד
  let active = -1;
  let width = 0;

  // המקום של ערך על הציר: מספר, או אמצע הרצועה של הקטגוריה
  const place = (a, value) => (a.categories ? a.categories.findIndex(([key]) => key === value) + 0.5 : value);
  const nameOf = (a, value) => (a.categories ? a.categories.find(([key]) => key === value)[1] : value);
  const low = (a) => a.min ?? 0;
  // רווח משמאל לגרף: גדל אם המספרים על הציר האנכי ארוכים (למשל 12,000)
  const padLeft = () => Math.max(PAD.left, 34 + 8.5 * Math.max(...tickList(y).map(([, t]) => String(t).length)));
  const px = (v) => padLeft() + ((width - padLeft() - PAD.right) * (v - (axis.categories ? 0 : low(axis)))) / (axis.categories?.length ?? axis.max - low(axis));
  const py = (v) => HEIGHT - PAD.bottom - ((HEIGHT - PAD.top - PAD.bottom) * (v - low(y))) / (y.max - low(y));
  const fmtVal = (a, v) => (a.format ? a.format(v) : v);
  // המספרים על ציר: ticks, או כפולות של step מ-min ועד max
  const tickList = (a) => {
    if (a.ticks) return a.ticks;
    const list = [];
    for (let v = Math.ceil(low(a) / a.step) * a.step || 0; v <= a.max; v += a.step) list.push([v, fmtVal(a, v)]);
    return list;
  };

  function gridSVG() {
    const l = padLeft(), r = width - PAD.right, t = PAD.top, b = HEIGHT - PAD.bottom;
    let out = "";
    for (const [v, label] of tickList(y)) {
      out += `<line class="${v === low(y) ? "chart-axis" : ""}" x1="${l}" x2="${r}" y1="${py(v)}" y2="${py(v)}"/>`;
      out += `<text class="chart-num" text-anchor="end" x="${l - 8}" y="${py(v) + 5}">${label}</text>`;
    }
    // אם הציר לא מתחיל במספר שמופיע עליו, הקו התחתון מצויר בנפרד
    if (!tickList(y).some(([v]) => v === low(y))) out += `<line class="chart-axis" x1="${l}" x2="${r}" y1="${b}" y2="${b}"/>`;
    const ticks = axis.categories
      ? axis.categories.map(([key, label]) => [place(axis, key), label])
      : axis.ticks || Array.from({ length: Math.floor((axis.max - low(axis)) / axis.step) + 1 }, (_, i) => [Math.ceil(low(axis) / axis.step) * axis.step + i * axis.step, 0])
        .filter(([v]) => v <= axis.max).map(([v]) => [v, fmtVal(axis, v)]);
    for (const [v, label] of ticks) {
      out += `<text class="chart-num" text-anchor="middle" x="${px(v)}" y="${b + 20}">${label}</text>`;
    }
    out += `<line class="chart-axis" x1="${l}" x2="${l}" y1="${t}" y2="${b}"/>`;
    out += `<text class="chart-title" x="${(l + r) / 2}" y="${HEIGHT - 8}">${axis.label}</text>`;
    out += `<text class="chart-title" transform="translate(18 ${(t + b) / 2}) rotate(-90)">${y.label}</text>`;
    return out;
  }

  function render() {
    if (!width) return;
    svg.setAttribute("viewBox", `0 0 ${width} ${HEIGHT}`);
    const marks = rows.map((row) => markerShape(seriesOf(row), px(place(axis, row[axis.key])), py(row[y.key]))).join("");
    const line = curve ? `<path class="chart-curve" d="M${curve.map(([cx, cy]) => `${px(cx).toFixed(1)} ${py(cy).toFixed(1)}`).join("L")}"/>` : "";
    svg.innerHTML = `<g class="chart-grid">${gridSVG()}</g>${line}${marks}<circle class="chart-active" r="13"/>`;
    showActive();
  }

  function showActive() {
    const spot = spots[active];
    const ring = svg.querySelector(".chart-active");
    if (ring) {
      ring.style.display = spot ? "" : "none";
      if (spot) {
        ring.setAttribute("cx", px(spot.x));
        ring.setAttribute("cy", py(spot.y));
      }
    }
    let text = "כל מדידה שתרשמו תופיע כאן כנקודה.";
    if (spot) {
      // בציר של קטגוריות לא רואים את הערך המספרי (למשל המהירות), ולכן הוא נכתב כאן
      const hidden = (r) => axes.filter((a) => a !== axis && !a.categories).map((a) => `, ${a.label} ${r[a.key]}`).join("");
      const who = spot.rows.map((r) => `מדידה ${r.n} (${series[seriesOf(r)]}${hidden(r)})`).join("; ");
      text = `${axis.label}: ${axis.categories ? nameOf(axis, spot.rows[0][axis.key]) : fmtVal(axis, spot.x)}. ${y.label}: ${fmtVal(y, spot.y)}. ${who}`;
    } else if (rows.length) {
      text = "בחרו נקודה בגרף כדי לראות את הפרטים שלה.";
    }
    if (readout.textContent !== text) readout.textContent = text;
  }

  function select(index) {
    if (index === active) return;
    active = index;
    showActive();
  }

  function draw(newRows) {
    rows = newRows;
    active = -1;
    const places = new Map();
    for (const row of rows) {
      const id = `${row[axis.key]}|${row[y.key]}`;
      if (!places.has(id)) places.set(id, { x: place(axis, row[axis.key]), y: row[y.key], rows: [] });
      places.get(id).rows.push(row);
    }
    spots = [...places.values()].sort((a, b) => a.x - b.x || a.y - b.y);

    const used = [...new Set(rows.map(seriesOf))].sort((a, b) => a - b);
    legend.hidden = !used.length;
    legend.replaceChildren(...used.map((i) => {
      const li = document.createElement("li");
      li.innerHTML = markerIcon(i);
      const text = document.createElement("span");
      text.textContent = series[i];
      li.append(text);
      return li;
    }));

    svg.setAttribute("aria-label", `גרף: ${y.label} לפי ${axis.label}. ${rows.length ? "כל המספרים מופיעים גם בטבלה." : "עדיין אין מדידות."}`);
    if (rows.length) {
      plot.tabIndex = 0;
      plot.setAttribute("role", "group");
      plot.setAttribute("aria-label", "נקודות הגרף. עוברים ביניהן במקשי החצים ימינה ושמאלה.");
    } else {
      plot.removeAttribute("tabindex");
      plot.removeAttribute("role");
      plot.removeAttribute("aria-label");
    }
    render();
  }

  function nearest(e) {
    const box = svg.getBoundingClientRect();
    const mx = ((e.clientX - box.left) * width) / box.width;
    const my = ((e.clientY - box.top) * HEIGHT) / box.height;
    let best = -1;
    let bestDistance = REACH;
    spots.forEach((s, i) => {
      const distance = Math.hypot(px(s.x) - mx, py(s.y) - my);
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    return best;
  }

  svg.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") select(nearest(e));
  });
  svg.addEventListener("pointerdown", (e) => select(nearest(e)));
  plot.addEventListener("keydown", (e) => {
    if (!spots.length) return;
    // ציר ה-x הולך משמאל לימין, ולכן חץ ימינה = ערך גדול יותר
    if (e.key === "ArrowRight") select(Math.min(spots.length - 1, active + 1));
    else if (e.key === "ArrowLeft") select(active < 0 ? spots.length - 1 : Math.max(0, active - 1));
    else if (e.key === "Escape") select(-1);
    else return;
    e.preventDefault();
  });

  // מציירים לפי הרוחב האמיתי, כדי שהמספרים לא יקטנו במסך צר
  new ResizeObserver(([entry]) => {
    const w = Math.round(entry.contentRect.width);
    if (w && w !== width) {
      width = w;
      render();
    }
  }).observe(plot);

  /** הגדרות חדשות לצירים, למשל ביחידה אחרת. הנקודות לא זזות אם המיקום לא השתנה */
  function setAxes({ x: newX, y: newY }) {
    if (newX) {
      axes = [newX].flat();
      axis = axes.find((a) => a.key === axis.key) ?? axes[0];
    }
    if (newY) y = newY;
    draw(rows);
  }

  function setCurve(points) {
    curve = points;
    render();
  }

  draw([]);
  return { draw, setAxes, setCurve };
}
