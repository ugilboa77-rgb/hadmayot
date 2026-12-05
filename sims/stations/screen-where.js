// =========================================================
// screen-where.js – מסך 2, "איפה?": מפה, בחירת תחנה ומקום, גרירה, כרטיס התחנה וטבלה
//
// על המפה יש בכל פעם תחנה אחת. משווים בעזרת הטבלה.
// המפה בדיונית. הכללים והמספרים נמצאים ב-model.js (SITES, RULES).
// כאן רק הציור, והוא מראה את המחירים: עשן שנסחף לעיר, ציפורים שחוצות את הרכס,
// מאגר שמציף, דגים שנעצרים מול הסכר וגלי רעש ליד בתים.
// =========================================================
import * as m from "./model.js";
import { createLoop, reducedMotion } from "../../shared/kit/loop.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { createMeasurements } from "../../shared/kit/measurements.js";

// ----- הגדרות שאפשר לשנות -----
const START = { station: "wind", site: "ridge" };   // ברירת המחדל, וגם אחרי איפוס
const HOMES_PER_ICON = 10000;                         // כל סמל של בית בכרטיס = 10,000 בתים
const SNAP = 70;                                      // כמה קרוב למקום (ביחידות של המפה) התחנה נצמדת אליו בגרירה

// ----- השמות לתלמיד -----
export const STATION_NAMES = { wind: "חוות רוח", hydro: "תחנה הידרואלקטרית", steam: "תחנה קיטורית" };
const STATION_SHORT = { wind: "חוות רוח", hydro: "הידרואלקטרית", steam: "קיטורית" };   // בטבלה
const STATION_BUTTONS = { wind: "רוח", hydro: "מים", steam: "קיטור" };   // על הכפתורים: קצר, כדי שייכנסו ברוחב 360
export const SITE_NAMES = {
  ridge: "רכס פתוח וגבוה", flyway: "רכס על נתיב נדידה", hill: "גבעה ליד הכפר",
  canyon: "ערוץ צר בהרים", valley: "עמק רחב עם כפר", coast: "חוף ליד הנמל", plain: "מישור באמצע",
};
const LEVELS = ["אין", "מעט", "הרבה"];
const UNKNOWN_TEXT = "לא נבדק";
const levelName = (v) => (v === m.UNKNOWN ? UNKNOWN_TEXT : LEVELS[v]);
const COST_NAMES = { air: "זיהום אוויר", animals: "בעלי חיים", land: "שטח שנפגע", view: "נוף", noise: "רעש ליד בתים" };
const COSTS = m.COST_KEYS.map((k) => [k, COST_NAMES[k]]);
// קירור ודלק (רק לתחנה הקיטורית)
const COOLING_CARD = { sea: "מי ים. הדלק מגיע באונייה.", towers: "מגדלי קירור. הדלק מגיע ברכבת או בצינור. יקר יותר ויעיל פחות." };
const COOLING_TABLE = { sea: "מי ים", towers: "מגדלי קירור" };

// ----- המפה: המקומות, השמות הקצרים על המפה ומקום השם -----
const SPOTS = {
  ridge:  { x: 545, y: 100, label: "רכס פתוח", lx: 545, ly: 46 },
  flyway: { x: 425, y: 80,  label: "רכס הנדידה", lx: 392, ly: 34 },
  hill:   { x: 262, y: 178, label: "גבעה ליד הכפר", lx: 275, ly: 124 },
  canyon: { x: 568, y: 262, label: "ערוץ צר", lx: 568, ly: 312 },
  valley: { x: 462, y: 380, label: "עמק רחב", lx: 462, ly: 472 },
  coast:  { x: 118, y: 300, label: "חוף ליד הנמל", lx: 140, ly: 392 },
  plain:  { x: 330, y: 318, label: "מישור", lx: 330, ly: 366 },
};
// תחנה קיטורית רחוק מהים: מסילה שמביאה דלק מקצה המפה (או מהנמל). המסלולים לא עוברים על תוויות
const RAIL = {
  ridge: "M560 108H640",
  flyway: "M442 92H475V0",
  hill: "M228 196L150 204L92 206",
  canyon: "M588 268H640",
  valley: "M488 390H640",
  plain: "M354 334H640",
};
const RIVER = "M640 236C612 240 590 252 568 262C548 272 536 300 512 326C496 344 478 364 462 380C440 402 400 420 350 430C290 442 240 452 190 458C150 462 120 466 84 470";

const house = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="mp-house" d="M-9 2L0 -7L9 2V10H-9Z"/></g>`;
const tower = (x, y, s = 1) => `<g class="mp-turbine" transform="translate(${x} ${y}) scale(${s})">
  <path class="mp-tower" d="M-2 0L2 0L3 24L-3 24Z"/>
  <g class="mp-blades">${[0, 120, 240].map((a) => `<path class="mp-blade" transform="rotate(${a})" d="M0 -2C4 -8 3 -16 0 -22C-2 -16 -3 -8 0 -2Z"/>`).join("")}</g>
  <circle class="mp-hub" r="2.6"/></g>`;
const bird = (x, y) => `<path class="mp-bird" d="M${x - 9} ${y - 4}Q${x - 4} ${y - 8} ${x} ${y}Q${x + 4} ${y - 8} ${x + 9} ${y - 4}"/>`;
const fish = (x, y, flip = false) => `<g class="mp-fish" transform="translate(${x} ${y}) ${flip ? "scale(-1 1)" : ""}"><path d="M-9 0Q-2 -6 6 0Q-2 6 -9 0ZM6 0L11 -4V4Z"/></g>`;

/** הרקע: ים, הרים, נהר, כפר, עיר, שדות, נתיב הנדידה */
function baseSVG() {
  const mountains = [[400, 120, 70], [470, 110, 80], [545, 140, 90], [610, 120, 70], [600, 300, 52], [530, 300, 46], [350, 100, 48]]
    .map(([x, y, s]) => `<path class="mp-mountain" d="M${x - s} ${y}L${x} ${y - s * 1.05}L${x + s} ${y}Z"/><path class="mp-snow" d="M${x - s * 0.22} ${y - s * 0.82}L${x} ${y - s * 1.05}L${x + s * 0.22} ${y - s * 0.82}Z"/>`).join("");
  const fields = [[420, 395], [452, 410], [486, 398], [508, 372], [430, 365]].map(([x, y], i) => `<rect class="mp-field${i % 2 ? " mp-field-2" : ""}" x="${x}" y="${y}" width="28" height="18" rx="2" transform="rotate(-12 ${x + 14} ${y + 9})"/>`).join("");
  return `
    <rect class="mp-land" width="640" height="480"/>
    <path class="mp-sea" d="M0 0H72C92 80 60 160 86 240C108 320 70 400 96 480H0Z"/>
    <path class="mp-shore" d="M72 0C92 80 60 160 86 240C108 320 70 400 96 480"/>
    <ellipse class="mp-valley" cx="470" cy="392" rx="105" ry="62"/>
    <ellipse class="mp-hill" cx="258" cy="186" rx="78" ry="46"/>
    <ellipse class="mp-hill mp-hill-2" cx="258" cy="182" rx="44" ry="24"/>
    ${mountains}
    <path class="mp-river" d="${RIVER}"/>
    ${fields}
    <g id="mp-village-valley">${house(470, 404)}${house(492, 418)}${house(448, 420)}${house(476, 432)}</g>
    <g>${house(146, 128)}${house(168, 118)}${house(156, 148)}${house(182, 140)}${house(134, 150)}</g>
    <text class="mp-small" x="140" y="102">כפר</text>
    <g>${[[170, 262, 1.5], [196, 250, 1.6], [222, 266, 1.5], [180, 290, 1.6], [208, 290, 1.5], [234, 290, 1.4], [196, 318, 1.5], [224, 316, 1.5]].map(([x, y, s]) => `<rect class="mp-building" x="${x - 9 * s / 1.5}" y="${y - 9 * s / 1.5}" width="${18 * s / 1.5}" height="${18 * s / 1.5}" rx="2"/>`).join("")}</g>
    <text class="mp-small" x="198" y="232">עיר</text>
    <path class="mp-pier" d="M86 306H50M64 306V292"/>
    <g class="mp-wind-key"><path class="mp-arrow" d="M18 250H66M56 242L66 250L56 258"/><text class="mp-small mp-key-text" x="40" y="236">רוח</text></g>
    <g id="mp-flyway">
      <path class="mp-flyway" d="M360 -4C384 40 410 70 422 110C432 140 430 160 420 184"/>
      <g id="mp-birds">${bird(372, 18)}${bird(398, 56)}${bird(420, 100)}${bird(428, 150)}</g>
    </g>
    <g id="mp-fish-down">${fish(300, 436)}${fish(380, 424)}${fish(250, 448)}</g>
    <g id="mp-fish-up">${fish(500, 340, true)}${fish(530, 306, true)}</g>`;
}

/** הסמל של התחנה, מצויר סביב 0,0 (המקום על המפה) */
function stationSVG(station, site, works) {
  if (station === "wind") {
    // חוות רוח: 5 טורבינות על המפה (בחווה עצמה 20)
    // הטורבינות מתחת לשם של המקום, כדי שלא יסתירו אותו
    const t = [[-27, -2], [0, -8], [27, -2], [-14, 24], [14, 24]].map(([x, y]) => tower(x, y, 1.25)).join("");
    return `<g class="mp-st mp-wind-farm">${t}</g>`;
  }
  if (station === "hydro") {
    // מאגר מעל הסכר: בערוץ צר וארוך, בעמק רחב ומציף. במקום בלי נהר: סכר קטן ויבש
    const lake = site === "valley"
      ? `<path class="mp-lake" d="M-4 -6C20 -40 70 -52 110 -40C130 -20 120 30 90 58C60 74 10 70 -10 48C-20 30 -16 10 -4 -6Z"/>`
      : site === "canyon"
        ? `<path class="mp-lake" d="M-4 -8C14 -18 40 -26 70 -26C72 -18 72 -10 70 -4C40 -2 16 6 -2 10Z"/>`
        : `<path class="mp-lake mp-dry" d="M-4 -8C10 -18 30 -20 46 -12C48 0 40 8 30 10C14 12 0 8 -4 -8Z"/>`;
    return `<g class="mp-st">${works ? lake : lake}<path class="mp-dam" d="M-12 -22L4 -18L4 22L-12 18Z"/><rect class="mp-plant" x="-30" y="-6" width="16" height="14" rx="2"/></g>`;
  }
  // תחנה קיטורית: מבנה וארובה. העשן מצויר בנפרד (נסחף ברוח)
  // בחוף: מיכל דלק ליד הרציף. בשאר המקומות: מגדל קירור
  const side = m.SITES[site].sea
    ? `<rect class="mp-tank-s" x="-36" y="0" width="12" height="16" rx="3"/>`
    : `<path class="mp-cooling" d="M-48 16C-43 6 -43 -6 -47 -20H-29C-33 -6 -33 6 -28 16Z"/>`;
  return `<g class="mp-st"><rect class="mp-plant" x="-24" y="-12" width="40" height="28" rx="3"/><rect class="mp-chimney" x="8" y="-38" width="9" height="30"/>${side}</g>`;
}

const levelIcon = (v) => `<svg class="st-level" viewBox="0 0 34 14" aria-hidden="true" focusable="false">${[0, 1].map((i) => `<rect x="${i * 18}" y="1" width="16" height="12" rx="2" class="${v > i ? "on" : "off"}"/>`).join("")}</svg>`;
// "לא נבדק": מסגרת מקווקווה בלי מילוי, כדי שלא ייראה כמו "אין"
const unknownIcon = '<svg class="st-level st-level-unknown" viewBox="0 0 34 14" aria-hidden="true" focusable="false"><rect x="1" y="1" width="32" height="12" rx="2"/></svg>';
const homeIcon = '<svg class="st-home" viewBox="-10 -9 20 20" aria-hidden="true" focusable="false"><path d="M-9 2L0 -7L9 2V10H-9Z"/></svg>';

// ===== המסך =====
export function setupWhere({ sim, live, $ }) {
  const svg = $("map");
  svg.innerHTML = `${baseSVG()}
    <g id="mp-effects"></g>
    <g id="mp-spots"></g>
    <g id="mp-station-g"><g id="mp-station"></g><circle class="mp-grab" id="mp-grab" r="44"/></g>
    <g id="mp-labels"></g>`;
  // השמות של המקומות מעל התחנה, כדי שהתחנה לא תסתיר אותם (ולא חוסמים את הגרירה)
  const spotsG = svg.querySelector("#mp-spots");
  spotsG.innerHTML = Object.entries(SPOTS).map(([k, s]) => `
    <g class="mp-spot" data-site="${k}"><circle class="mp-spot-ring" cx="${s.x}" cy="${s.y}" r="15"/></g>`).join("");
  svg.querySelector("#mp-labels").innerHTML = Object.entries(SPOTS).map(([k, s]) =>
    `<text class="mp-label" data-site="${k}" x="${s.lx}" y="${s.ly}">${s.label}</text>`).join("");
  const stationG = svg.querySelector("#mp-station-g");
  const stationEl = svg.querySelector("#mp-station");
  const effects = svg.querySelector("#mp-effects");

  const state = { ...START };
  const stationCtl = createSegmented($("c-station"), {
    label: "איזו תחנה", options: m.STATIONS.map((k) => [k, STATION_BUTTONS[k]]), value: state.station,
    onChange: (v) => { state.station = v; changed(); },
  });
  const siteCtl = createSegmented($("c-site"), {
    label: "איפה", options: m.SITE_KEYS.map((k) => [k, SITE_NAMES[k]]), value: state.site,
    onChange: (v) => { state.site = v; changed(); },
  });
  $("c-site").querySelector(".seg").classList.add("st-grid2");

  let result = m.whereResult(state);

  /** ההשפעות על המפה, לפי התחנה, המקום והתוצאה */
  function effectsSVG() {
    const s = SPOTS[state.site];
    if (!result.works) return "";
    let out = "";
    if (state.station === "steam") {
      // העשן נסחף ברוח: מהחוף לכיוון העיר
      const big = result.air === m.MUCH;
      out += `<g id="mp-smoke">${[0, 1, 2, 3, 4, 5].map((i) => `<circle class="mp-smoke" data-i="${i}" r="10"/>`).join("")}</g>`;
      if (big) out += "";
      // הדלק: אונייה ליד הרציף בחוף, או מסילה מקצה המפה
      if (m.SITES[state.site].sea) out += `<path class="mp-ship" d="M24 300H60L54 312H30Z"/><rect class="mp-ship" x="34" y="292" width="14" height="8"/>`;
      else if (RAIL[state.site]) out += `<path class="mp-rail-ties" d="${RAIL[state.site]}"/><path class="mp-rail" d="${RAIL[state.site]}"/>`;
    }
    if (state.station === "wind" && result.noise > 0) {
      // גלי רעש מהטורבינות לכיוון הבתים: בגבעה הכפר במערב, בחוף העיר במזרח
      const dir = state.site === "coast" ? 1 : -1;
      const x = s.x + dir * 42, sweep = dir > 0 ? 1 : 0;
      out += `<g class="mp-noise">${[16, 28, 40].map((r) => `<path d="M${x} ${s.y - r * 0.9 - 8}A${r} ${r} 0 0 ${sweep} ${x} ${s.y + r * 0.9 - 8}"/>`).join("")}</g>`;
    }
    if (state.station === "hydro" && state.site === "valley") {
      // הדגים נעצרים מול הסכר
      out += `<path class="mp-stop" d="M${s.x - 26} ${s.y + 22}l12 12M${s.x - 14} ${s.y + 22}l-12 12"/>`;
    }
    return out;
  }

  function render() {
    result = m.whereResult(state);
    const s = SPOTS[state.site];
    stationEl.innerHTML = stationSVG(state.station, state.site, result.works);
    stationG.setAttribute("transform", `translate(${s.x} ${s.y})`);
    stationG.classList.toggle("is-off", !result.works);
    effects.innerHTML = effectsSVG();
    // הכפר בעמק מתחת למים, ודגים לא עוברים את הסכר
    const flooded = state.station === "hydro" && state.site === "valley";
    svg.querySelector("#mp-village-valley").classList.toggle("is-flooded", flooded);
    svg.querySelector("#mp-fish-up").toggleAttribute("hidden", flooded);
    svg.querySelectorAll(".mp-spot, .mp-label").forEach((g) => g.classList.toggle("is-on", g.dataset.site === state.site));
    renderCard();
  }

  // ----- כרטיס התחנה -----
  function renderCard() {
    $("card-title").textContent = `${STATION_NAMES[state.station]}: ${SITE_NAMES[state.site]}`;
    const status = $("card-status");
    status.textContent = result.works ? "" : "התחנה לא יכולה לעבוד כאן.";
    status.hidden = result.works;
    const rows = [];
    rows.push(["עובדת", result.works ? "כן" : "לא"]);
    if (state.station === "wind") rows.push(["בחווה", `${m.ANCHORS.wind.turbines} טורבינות`]);
    const icons = Math.round(result.homes / HOMES_PER_ICON);
    rows.push(["חשמל", result.works
      ? `<span class="st-homes-num">לכ-${result.homes.toLocaleString("he-IL")} בתים</span><span class="st-homes" aria-hidden="true">${homeIcon.repeat(icons)}</span>`
      : "אין"]);
    if (state.station === "steam" && result.works) rows.push(["קירור ודלק", COOLING_CARD[result.cooling]]);
    let unknown = false;
    for (const [k, name] of COSTS) {
      const v = result[k];
      if (v === m.UNKNOWN) unknown = true;
      rows.push([name, v === null ? "—" : v === m.UNKNOWN ? `${unknownIcon}<span>${UNKNOWN_TEXT}</span>` : `${levelIcon(v)}<span>${LEVELS[v]}</span>`]);
    }
    $("card-list").innerHTML = rows.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join("");
    $("card-key").hidden = !result.works;
    $("card-unknown").hidden = !unknown;
  }

  function say() {
    const t = `${STATION_NAMES[state.station]}, ${SITE_NAMES[state.site]}. `;
    live.say(t + (result.works ? `התחנה עובדת. חשמל לכ-${result.homes.toLocaleString("he-IL")} בתים.` : "התחנה לא יכולה לעבוד כאן."));
  }
  function changed() { render(); say(); }

  // ----- גרירה: Pointer Events, ונצמדת למקום הקרוב -----
  const grab = svg.querySelector("#mp-grab");
  let drag = null;
  const toMap = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [p.x, p.y];
  };
  grab.addEventListener("pointerdown", (e) => {
    const [x, y] = toMap(e);
    const s = SPOTS[state.site];
    drag = { id: e.pointerId, dx: s.x - x, dy: s.y - y };
    grab.setPointerCapture(e.pointerId);
    svg.classList.add("is-dragging");
    e.preventDefault();
  });
  grab.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = toMap(e);
    const nx = Math.max(20, Math.min(620, x + drag.dx)), ny = Math.max(20, Math.min(460, y + drag.dy));
    stationG.setAttribute("transform", `translate(${nx} ${ny})`);
    drag.at = [nx, ny];
  });
  function endDrag() {
    if (!drag) return;
    const at = drag.at;
    drag = null;
    svg.classList.remove("is-dragging");
    if (!at) return;
    // המקום הקרוב ביותר. רחוק מכל מקום: התחנה חוזרת
    let best = null, bestD = SNAP;
    for (const [k, s] of Object.entries(SPOTS)) {
      const d = Math.hypot(s.x - at[0], s.y - at[1]);
      if (d < bestD) { best = k; bestD = d; }
    }
    if (best && best !== state.site) {
      state.site = best;
      siteCtl.set(best);
      changed();
    } else {
      render();
      if (!best) live.say("התחנה חזרה למקום שלה. אפשר לבחור מקום גם ברשימה.");
    }
  }
  grab.addEventListener("pointerup", endDrag);
  grab.addEventListener("pointercancel", endDrag);
  grab.addEventListener("lostpointercapture", endDrag);
  // במגע: בלי זה הדפדפן קוטע את הגרירה וגולל את הדף. רק באזור הגרירה
  grab.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });

  // ----- אנימציה: טורבינות, עשן וציפורים. בצמצום תנועה הכול עומד -----
  let active = false, t = 0;
  createLoop(sim, (dt) => {
    if (!active) return;
    const calm = reducedMotion();
    if (!calm) t += dt;
    const spin = result.works ? (t * 160 * (m.SITES[state.site].wind || 0)) % 360 : 0;
    svg.querySelectorAll("#mp-station .mp-blades").forEach((b) => b.setAttribute("transform", `rotate(${spin.toFixed(1)})`));
    const s = SPOTS[state.site];
    svg.querySelectorAll(".mp-smoke").forEach((c, i) => {
      const k = calm ? (i + 0.5) / 6 : (t * 0.25 + i / 6) % 1;
      // מהארובה (בערך 12, -38 מהמקום) לכיוון העיר
      c.setAttribute("cx", (s.x + 12 + k * 95).toFixed(1));
      c.setAttribute("cy", (s.y - 40 - k * 22 + k * k * 18).toFixed(1));
      c.setAttribute("r", (7 + k * 14).toFixed(1));
      c.style.opacity = (0.85 - k * 0.45).toFixed(2);
    });
    const birds = svg.querySelector("#mp-birds");
    birds.setAttribute("transform", calm ? "" : `translate(0 ${((t * 14) % 40 - 20).toFixed(1)})`);
  });

  // ----- טבלת המדידות (בלי גרף: כמעט כל העמודות הן רמות) -----
  const lv = (v) => (v === -1 ? "—" : levelName(v));   // -1: התחנה לא עובדת
  const table = createMeasurements($("table-2"), {
    title: "השוואת תחנות כוח: מסך 2, איפה?",
    storageKey: "stations-where-2",   // העמודות השתנו בסבב שיפורים 1, ולכן שמירה ישנה לא נטענת
    caption: "המדידות שלי: מסך 2",
    columns: [
      { key: "station", label: "תחנה", format: (v) => STATION_SHORT[v] },
      { key: "site", label: "מקום", format: (v) => SITE_NAMES[v] },
      { key: "works", label: "עובדת", format: (v) => ({ 1: "כן", 0: "לא" })[v] },
      { key: "homes", label: "בתים", result: true, format: (v) => (Number.isFinite(v) ? v.toLocaleString("he-IL") : undefined) },
      ...COSTS.map(([k, name]) => ({ key: k, label: k === "noise" ? "רעש" : name, format: lv })),
      { key: "cooling", label: "קירור ודלק", format: (v) => (v === "-" ? "—" : COOLING_TABLE[v]) },
    ],
    seriesOf: (row) => m.STATIONS.indexOf(row.station),
    live,
    onChange: (rows) => { $("record-status-2").textContent = rows.length ? `בטבלה: ${rows.length}` : ""; },
  });
  $("record-2").addEventListener("click", () => {
    const r = m.whereResult(state);
    const row = table.add({
      station: state.station, site: state.site, works: r.works ? 1 : 0, homes: r.homes,
      ...Object.fromEntries(COSTS.map(([k]) => [k, r[k] ?? -1])),
      cooling: r.cooling ?? "-",
    });
    $("record-status-2").textContent = `מדידה ${row.n} נרשמה`;
    live.say(`מדידה ${row.n} נרשמה. ${STATION_NAMES[state.station]}, ${SITE_NAMES[state.site]}.`, 0);
  });

  function reset() {
    Object.assign(state, START);
    stationCtl.set(state.station);
    siteCtl.set(state.site);
    render();
  }

  render();
  return {
    reset,
    setActive(on) { active = on; },
    describe: () => "מפה בדיונית במבט מלמעלה: ים וחוף עם נמל ועיר, מישור באמצע, גבעה ליד כפר, רכסים גבוהים, ובהם רכס שציפורים עוברות בו בנדידה, ונהר שיוצא מערוץ צר בהרים ועובר בעמק רחב עם כפר ושדות. בוחרים תחנה ומקום, או גוררים את התחנה למקום על המפה. כרטיס התחנה מראה אם היא עובדת, לכמה בתים יש ממנה חשמל, ואת המחירים: זיהום אוויר, בעלי חיים, שטח שנפגע, נוף ורעש, ברמות אין, מעט או הרבה, או \"לא נבדק\" כשלא מצאנו מקור. לתחנה הקיטורית מופיע גם איך היא מתקררת ואיך הדלק מגיע.",
  };
}
