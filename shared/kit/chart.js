// =========================================================
// chart.js – גרף נקודות של המדידות
//   const chart = createChart(host, {
//     label: "גרף: מד חשמל לפי מהירות",
//     x: { key: "speed", label: "מהירות", max: 10, step: 2 },
//     y: { key: "value", label: "מד חשמל", max: 100, step: 20 },
//     series: ["מגנט חלש, 10 ליפופים", …],     // עד 9, בסדר קבוע
//     seriesOf: (row) => 0,                     // המקום ברשימת series
//   });
//   chart.draw(rows)
//
// בכוונה אין קו בין הנקודות: התלמידים מגלים את הקשר בעצמם.
// נגיעה, עכבר או מקשי החצים בוחרים נקודה, והפרטים שלה מופיעים
// מתחת לגרף. אותם מספרים נמצאים גם בטבלה.
// =========================================================

import { markerIcon, markerShape, MAX_SERIES } from "./markers.js";

const PAD = { top: 14, right: 16, bottom: 54, left: 66 };
const HEIGHT = 320;
const REACH = 32; // כמה קרוב לנקודה צריך להיות כדי לבחור אותה (פיקסלים)

export function createChart(host, { label, x, y, series, seriesOf }) {
  if (series.length > MAX_SERIES) throw new Error(`אפשר עד ${MAX_SERIES} סדרות בגרף`);

  host.classList.add("chart");
  host.innerHTML = `
    <div class="chart-plot"><svg class="chart-svg" role="img"></svg></div>
    <p class="chart-readout" role="status"></p>
    <ul class="chart-legend" aria-label="מקרא"></ul>`;
  const plot = host.querySelector(".chart-plot");
  const svg = host.querySelector("svg");
  const legend = host.querySelector(".chart-legend");
  const readout = host.querySelector(".chart-readout");

  let rows = [];
  let spots = []; // מקומות בגרף. מדידות שנמצאות בדיוק באותו מקום מקובצות יחד
  let active = -1;
  let width = 0;

  const px = (v) => PAD.left + ((width - PAD.left - PAD.right) * v) / x.max;
  const py = (v) => HEIGHT - PAD.bottom - ((HEIGHT - PAD.top - PAD.bottom) * v) / y.max;

  function gridSVG() {
    const l = PAD.left, r = width - PAD.right, t = PAD.top, b = HEIGHT - PAD.bottom;
    let out = "";
    for (let v = 0; v <= y.max; v += y.step) {
      out += `<line class="${v === 0 ? "chart-axis" : ""}" x1="${l}" x2="${r}" y1="${py(v)}" y2="${py(v)}"/>`;
      out += `<text class="chart-num" text-anchor="end" x="${l - 8}" y="${py(v) + 5}">${v}</text>`;
    }
    for (let v = 0; v <= x.max; v += x.step) {
      out += `<text class="chart-num" text-anchor="middle" x="${px(v)}" y="${b + 20}">${v}</text>`;
    }
    out += `<line class="chart-axis" x1="${l}" x2="${l}" y1="${t}" y2="${b}"/>`;
    out += `<text class="chart-title" x="${(l + r) / 2}" y="${HEIGHT - 8}">${x.label}</text>`;
    out += `<text class="chart-title" transform="translate(18 ${(t + b) / 2}) rotate(-90)">${y.label}</text>`;
    return out;
  }

  function render() {
    if (!width) return;
    svg.setAttribute("viewBox", `0 0 ${width} ${HEIGHT}`);
    const marks = rows.map((row) => markerShape(seriesOf(row), px(row[x.key]), py(row[y.key]))).join("");
    svg.innerHTML = `<g class="chart-grid">${gridSVG()}</g>${marks}<circle class="chart-active" r="13"/>`;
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
      const who = spot.rows.map((r) => `מדידה ${r.n} (${series[seriesOf(r)]})`).join("; ");
      text = `${x.label}: ${spot.x}. ${y.label}: ${spot.y}. ${who}`;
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
      const place = `${row[x.key]}|${row[y.key]}`;
      if (!places.has(place)) places.set(place, { x: row[x.key], y: row[y.key], rows: [] });
      places.get(place).rows.push(row);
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

    svg.setAttribute("aria-label", `${label}. ${rows.length ? "כל המספרים מופיעים גם בטבלה." : "עדיין אין מדידות."}`);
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

  draw([]);
  return { draw };
}
