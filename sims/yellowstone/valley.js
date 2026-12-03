// =========================================================
// valley.js – הציור של העמק בחתך רוחב ("יומן שדה")
//
// drawValley(svg, view) מצייר מחדש את כל העמק לפי מצב אחד של המודל.
// view: { year, level, W, E, Bi, P, C, V, B, G, kills, fear, big }
//   big: מסך צר, הסמלים גדולים פי 1.35.
//   fear: כמה האילים מתרחקים מהגדות (0–1), φ·W/(W+W50) מהמודל.
// הציור דטרמיניסטי: אותו מצב = אותו ציור, בלי קפיצות בין שנים.
// הצבעים ב-yellowstone.css. טקסט בציור: רק השנה ו"מי תהום". המקרא ב-HTML (drawLegend).
// =========================================================

const NS = "http://www.w3.org/2000/svg";
export const VIEW_W = 960;
export const VIEW_H = 490;

// ----- הגאומטריה של העמק (יחידות של viewBox) -----
const FLOOR_Y = 330;          // גובה קרקעית העמק (מישור ההצפה)
const RIVER_X = 480;          // מרכז הנהר
const LEFT_TOP = [0, 205];    // ראש המדרון השמאלי
const LEFT_FOOT = 260;        // תחתית המדרון השמאלי
const RIGHT_FOOT = 700;
const RIGHT_TOP = [960, 195];
const BEDROCK_Y = 446;        // סלע
const PER_ELK = 1;            // כל סמל של איל = 1,000 אילים (E באלפים)
const PER_WOLF = 10;          // כל סמל של זאב = 10 זאבים
const PER_BISON = 25;         // כל ביזון = 25 נקודות מדד
const PER_PRED = 25;          // כל דוב, פומה או קויוט = 25 נקודות מדד

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const n = (v) => +v.toFixed(1);

/** הנהר והקרקע לפי מי התהום: נמוכים = ערוץ עמוק וצר. גבוהים = רחב ורדוד */
export function channel(G) {
  const t = clamp01((G - 0.2) / 0.8);   // 0 = מי תהום הכי נמוכים, 1 = מלאים
  const half = 30 + 50 * t;             // חצי הרוחב של הערוץ
  const depth = 74 - 54 * t;            // העומק
  const bank = 4 + 18 * t;              // כמה הגדה משופעת (קטן = תלולה)
  const waterTable = FLOOR_Y + 10 + 84 * (1 - t); // קו מי התהום
  // גובה המים בערוץ: קרוב לפני הקרקע כשמי התהום גבוהים, רק פס דק בתחתית כשהם נמוכים
  const waterY = Math.min(FLOOR_Y + depth - 8, Math.max(FLOOR_Y + 6, waterTable - 4));
  return { t, half, depth, bank, waterTable, waterY };
}

/** קו פני הקרקע, משמאל לימין, כולל הערוץ */
function surface(ch) {
  const l = RIVER_X - ch.half, r = RIVER_X + ch.half, b = FLOOR_Y + ch.depth;
  return [
    LEFT_TOP, [LEFT_FOOT, FLOOR_Y], [l, FLOOR_Y], [l + ch.bank, b], [r - ch.bank, b], [r, FLOOR_Y],
    [RIGHT_FOOT, FLOOR_Y], RIGHT_TOP,
  ];
}
const pts = (list) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");

/** הגובה של פני הקרקע במדרונות, ל-x מסוים (לבעלי החיים) */
function slopeY(x) {
  if (x <= LEFT_FOOT) return LEFT_TOP[1] + (FLOOR_Y - LEFT_TOP[1]) * (x / LEFT_FOOT);
  if (x >= RIGHT_FOOT) return FLOOR_Y - (FLOOR_Y - RIGHT_TOP[1]) * ((x - RIGHT_FOOT) / (VIEW_W - RIGHT_FOOT));
  return FLOOR_Y;
}

// ----- סמלים: מוגדרים פעם אחת ב-<defs> -----
// הצבע נכתב ב-style של כל צורה: כללי CSS של העמוד לא מגיעים לתוך <use>.
// המשתנים מוגדרים ב-yellowstone.css (.yv). הערך השני הוא ברירת מחדל, למקרא שמחוץ לציור.
const INK = "stroke:var(--yv-ink,#2B2A22);stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke";
const SYM_STYLE = {
  "yv-elk": `fill:var(--yv-elk,#A0683C);stroke-width:1.5px;${INK}`,
  "yv-elk-rump": "fill:var(--yv-elk-rump,#EADBC0)",
  "yv-antler": `fill:none;stroke-width:1.8px;${INK}`,
  "yv-wolf": `fill:var(--yv-wolf,#7A7A72);stroke-width:1.5px;${INK}`,
  "yv-coyote": `fill:var(--yv-coyote,#B89A6E);stroke-width:1.5px;${INK}`,
  "yv-bison": `fill:var(--yv-bison,#5A4330);stroke-width:1.5px;${INK}`,
  "yv-horn": "fill:none;stroke:#F5EFE2;stroke-width:1.5px;stroke-linecap:round;vector-effect:non-scaling-stroke",
  "yv-bear": `fill:var(--yv-bear,#4A3626);stroke-width:1.5px;${INK}`,
  "yv-bird": `fill:var(--yv-bird,#C2702E);stroke-width:1.2px;${INK}`,
  "yv-raven": `fill:none;stroke-width:2.5px;${INK}`,
};
const SYMBOLS_RAW = `
  <symbol id="yv-elk" viewBox="-2 -12 44 40" overflow="visible">
    <path class="yv-antler" d="M8 2L5 -9M5.5 -5L1 -8M6.5 -2L11 -9M9.5 -5L13 -7"/>
    <path class="yv-elk" d="M6 8C5 4 6 1 8 1C10 1 11 3 12 6L14 9C18 7 27 7 32 9C35 10 36 13 35 16L35 26L32.5 26L32 18C28 19 20 19 16 18L15.5 26L13 26L13 16C10 14 9 11 8 9Z"/>
    <path class="yv-elk-rump" d="M31 9.5C34 10 35.5 12.5 35 15.5C33 14 31.5 12 31 9.5Z"/>
  </symbol>
  <symbol id="yv-wolf" viewBox="-2 -4 44 32" overflow="visible">
    <path class="yv-wolf" d="M3 9L6 3L8 6L10 3L11 8C15 7 24 7 29 9C32 8 36 7 39 4C38 9 35 12 31 13L31 22L28.5 22L28 15C24 16 19 16 15 15L14 22L11.5 22L11.5 13C8 13 5 12 3 9Z"/>
  </symbol>
  <symbol id="yv-coyote" viewBox="-2 -4 44 32" overflow="visible">
    <path class="yv-coyote" d="M3 9L6 2L8 6L10 2L11 8C15 7 24 7 29 9C32 9 35 10 38 14C35 14 32 13 31 13L31 22L28.5 22L28 15C24 16 19 16 15 15L14 22L11.5 22L11.5 13C8 13 5 12 3 9Z"/>
  </symbol>
  <symbol id="yv-bison" viewBox="-2 -6 48 38" overflow="visible">
    <path class="yv-bison" d="M3 14C2 9 5 6 9 6C11 1 18 -2 24 1C30 2 37 4 40 9C42 12 42 16 41 19L41 28L38 28L37.5 21C32 22 24 22 19 21L18 28L15 28L14.5 20C11 20 9 19 7 18C5 18 3 17 3 14Z"/>
    <path class="yv-horn" d="M6 7C5 5 5.5 3 7 2"/>
  </symbol>
  <symbol id="yv-bear" viewBox="-2 -6 46 36" overflow="visible">
    <path class="yv-bear" d="M3 13C2 9 4 6 8 6C9 4 11 4 12 6C17 3 27 3 33 5C38 6 41 10 41 15L41 26L37.5 26L37 19C31 20 24 20 19 19L18.5 26L15 26L14.5 18C11 18 8 17 6 16C4 16 3 15 3 13Z"/>
  </symbol>
  <symbol id="yv-bird" viewBox="0 0 16 12" overflow="visible">
    <path class="yv-bird" d="M2 8C3 4 7 3 10 5L14 3L12 7C11 10 6 11 2 8Z"/>
  </symbol>
  <symbol id="yv-raven" viewBox="0 0 24 12" overflow="visible">
    <path class="yv-raven" d="M1 7C5 2 9 2 12 6C15 2 19 2 23 7"/>
  </symbol>
`;
const SYMBOLS = SYMBOLS_RAW.replace(/class="(yv-[a-z-]+)"/g, (m, c) => `${m} style="${SYM_STYLE[c] || ""}"`);

let uid = 0;
/** מכין את ה-SVG פעם אחת: defs, שכבות ריקות */
export function setupValley(svg) {
  const id = `yv${++uid}`;
  svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${VIEW_H}`);
  svg.innerHTML = `
    <defs>
      ${SYMBOLS}
      <clipPath id="${id}-ground"><polygon class="yv-clip"/></clipPath>
    </defs>
    <rect class="yv-paper" width="${VIEW_W}" height="${VIEW_H}"/>
    <path class="yv-ridge" d="M0 150L90 104L170 128L260 86L360 118L450 92L560 124L650 80L760 116L860 90L960 120L960 260L0 260Z"/>
    <g class="yv-layers" clip-path="url(#${id}-ground)">
      <rect class="yv-soil" x="0" y="0" width="${VIEW_W}" height="${VIEW_H}"/>
      <rect class="yv-wet"/>
      <rect class="yv-rock" x="0" y="${BEDROCK_Y}" width="${VIEW_W}" height="${VIEW_H - BEDROCK_Y}"/>
    </g>
    <line class="yv-table"/>
    <text class="yv-label yv-table-label"></text>
    <g class="yv-river"></g>
    <polyline class="yv-grass"/>
    <polyline class="yv-ground"/>
    <g class="yv-cracks"></g>
    <g class="yv-plants"></g>
    <g class="yv-beavers"></g>
    <g class="yv-animals"></g>
    <g class="yv-birds"></g>
    <text class="yv-year" x="${VIEW_W / 2}" y="62"></text>
  `;
  return svg;
}

const q = (svg, sel) => svg.querySelector(sel);
const el = (tag, attrs) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
let iconScale = 1;   // במסך צר הסמלים גדולים יותר (view.big)
const use = (sym, x, y, w, flip = false, cls = "") => {
  // x, y: נקודת הרגליים (מרכז תחתון). flip: הפנים ימינה
  w *= iconScale;
  const h = w * 0.75;
  const g = el("g", { transform: `translate(${n(x)} ${n(y)})${flip ? " scale(-1 1)" : ""}`, class: cls });
  g.append(el("use", { href: `#yv-${sym}`, x: n(-w / 2), y: n(-h), width: n(w), height: n(h) }));
  return g;
};

/** ערבה אחת: גבעולים ועלווה. h = גובה. browsed: רק גדם קצר שנאכל */
function willow(x, h, browsed) {
  const g = el("g", { class: browsed ? "yv-stub" : "yv-willow" });
  if (browsed) {
    g.append(el("path", { d: `M${x - 5} ${FLOOR_Y}L${x - 4} ${FLOOR_Y - 9}M${x} ${FLOOR_Y}L${x} ${FLOOR_Y - 12}M${x + 5} ${FLOOR_Y}L${x + 4} ${FLOOR_Y - 8}`, class: "yv-stems" }));
    return g;
  }
  const top = FLOOR_Y - h;
  g.append(el("path", { d: `M${x} ${FLOOR_Y}L${x - 6} ${top + h * 0.3}M${x} ${FLOOR_Y}L${x} ${top + 4}M${x} ${FLOOR_Y}L${x + 6} ${top + h * 0.3}`, class: "yv-stems" }));
  const w = 10 + h * 0.32;
  g.append(el("path", {
    class: "yv-leaves",
    d: `M${x} ${top}C${x + w * 0.9} ${top + h * 0.15} ${x + w} ${top + h * 0.55} ${x + w * 0.55} ${FLOOR_Y - h * 0.22}` +
       `C${x + w * 0.2} ${FLOOR_Y - h * 0.12} ${x - w * 0.2} ${FLOOR_Y - h * 0.12} ${x - w * 0.55} ${FLOOR_Y - h * 0.22}` +
       `C${x - w} ${top + h * 0.55} ${x - w * 0.9} ${top + h * 0.15} ${x} ${top}Z`,
  }));
  return g;
}

/** מקומות קבועים לבעלי חיים: [x, y, הפנים ימינה] */
function slopeSlots(fromX, toX, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const x = fromX + (toX - fromX) * (count === 1 ? 0.5 : i / (count - 1));
    out.push([x, slopeY(x)]);
  }
  return out;
}

/** מצייר את כל העמק לפי view */
export function drawValley(svg, view) {
  const lv = view.level || 4;
  iconScale = view.big ? 1.35 : 1;
  const ch = channel(lv >= 2 ? view.G : 1);
  const ground = surface(ch);
  const poly = [...ground, [VIEW_W, VIEW_H], [0, VIEW_H]];

  q(svg, ".yv-clip").setAttribute("points", pts(poly));
  const wet = q(svg, ".yv-wet");
  wet.setAttribute("x", 0); wet.setAttribute("y", n(ch.waterTable));
  wet.setAttribute("width", VIEW_W); wet.setAttribute("height", n(BEDROCK_Y - ch.waterTable));
  q(svg, ".yv-ground").setAttribute("points", pts(ground));
  // עשב רק על המדרונות ועל מישור ההצפה, לא בתוך הערוץ
  q(svg, ".yv-grass").setAttribute("points", pts(ground.slice(0, 3)) + " " + pts(ground.slice(5)));

  // קו מי התהום והתווית. ברמה 1 אין מי תהום בציור
  const table = q(svg, ".yv-table"), label = q(svg, ".yv-table-label");
  table.toggleAttribute("hidden", lv < 2);
  label.toggleAttribute("hidden", lv < 2);
  q(svg, ".yv-layers .yv-wet").toggleAttribute("hidden", lv < 2);
  table.setAttribute("x1", 40); table.setAttribute("x2", VIEW_W - 40);
  table.setAttribute("y1", n(ch.waterTable)); table.setAttribute("y2", n(ch.waterTable));
  label.setAttribute("x", 130); label.setAttribute("y", n(ch.waterTable + 36));
  label.textContent = "מי תהום";

  // ----- הנהר, הבריכה והסכר -----
  const river = q(svg, ".yv-river");
  river.replaceChildren();
  const B = lv >= 2 ? view.B : 0;
  const dam = B >= 0.5;
  const l = RIVER_X - ch.half, r = RIVER_X + ch.half, bottom = FLOOR_Y + ch.depth;
  const wy = dam ? Math.min(ch.waterY, FLOOR_Y + 5) : ch.waterY;
  // רוחב המים בגובה wy: בין שתי הגדות המשופעות
  const k = (wy - FLOOR_Y) / ch.depth;
  river.append(el("polygon", {
    class: "yv-water",
    points: pts([[l + ch.bank * k, wy], [r - ch.bank * k, wy], [r - ch.bank, bottom], [l + ch.bank, bottom]]),
  }));
  if (dam) {
    // בריכה שמתפשטת מעבר לגדות, וסכר של ענפים בתחתית הערוץ. המים עוברים מעליו
    const spread = 14 + 30 * clamp01(B / 12);
    river.append(el("path", { class: "yv-pond", d: `M${n(l - spread)} ${FLOOR_Y + 1}Q${RIVER_X} ${FLOOR_Y + 10} ${n(r + spread)} ${FLOOR_Y + 1}Z` }));
    const dw = (ch.half - ch.bank) * 0.7, top = bottom - ch.depth * 0.8;
    river.append(el("path", { class: "yv-dam", d: `M${n(RIVER_X - dw)} ${n(bottom)}Q${n(RIVER_X - dw * 0.8)} ${n(top)} ${RIVER_X} ${n(top)}Q${n(RIVER_X + dw * 0.8)} ${n(top)} ${n(RIVER_X + dw)} ${n(bottom)}Z` }));
    const sticks = [];
    for (let i = 1; i <= 3; i++) {
      const y = top + (bottom - top) * (i / 4), w = dw * (0.45 + 0.13 * i);
      sticks.push(`M${n(RIVER_X - w)} ${n(y + 2)}L${n(RIVER_X + w)} ${n(y - 2)}`);
    }
    river.append(el("path", { class: "yv-sticks", d: sticks.join("") }));
  }

  // ----- סדקים בגדות: יציבות נמוכה (מעט ערבות ומעט בונים) -----
  const cracks = q(svg, ".yv-cracks");
  cracks.replaceChildren();
  const stable = 0.7 * view.V + 0.3 * (B / 20) * 100;
  // ברמה 1 אין בונים ומי תהום בציור, ולכן גם לא סדקים
  const nCracks = lv < 2 ? 0 : Math.round((1 - clamp01(stable / 60)) * 3);
  for (let i = 0; i < nCracks; i++) {
    const y = FLOOR_Y + ch.depth * (0.25 + 0.22 * i);
    const kk = (y - FLOOR_Y) / ch.depth;
    cracks.append(el("path", { class: "yv-crack", d: `M${n(l + ch.bank * kk - 1)} ${n(y)}l-10 4l-6 -3` }));
    cracks.append(el("path", { class: "yv-crack", d: `M${n(r - ch.bank * kk + 1)} ${n(y + 6)}l10 4l6 -3` }));
  }

  // ----- ערבות: 6 מקומות בכל צד. במקום ריק יש גדם שנאכל -----
  const plants = q(svg, ".yv-plants");
  plants.replaceChildren();
  const SLOTS = 12;
  const plain = (RIVER_X - LEFT_FOOT) - ch.half;   // רוחב מישור ההצפה מהגדה עד המדרון
  const count = Math.round(clamp01(view.V / 100) * SLOTS);
  const h = 26 + 46 * clamp01(view.V / 100);
  for (let i = 0; i < SLOTS; i++) {
    const side = i % 2 === 0 ? -1 : 1, j = Math.floor(i / 2);
    const x = RIVER_X + side * (ch.half + 16 + j * (plain - 30) / 5);
    plants.append(willow(n(x), h, i >= count));
  }

  // ----- בונים: בקתה ליד הגדה לכל 4 מושבות (לפחות אחת כשיש סכר) -----
  const beavers = q(svg, ".yv-beavers");
  beavers.replaceChildren();
  const lodges = B >= 0.5 ? Math.max(1, Math.min(4, Math.round(B / 4))) : 0;
  for (let i = 0; i < lodges; i++) {
    const side = i % 2 === 0 ? 1 : -1, j = Math.floor(i / 2);
    const x = RIVER_X + side * (ch.half + 10 + j * (plain - 20));
    beavers.append(el("path", { class: "yv-lodge", d: `M${n(x - 16)} ${FLOOR_Y}Q${n(x)} ${FLOOR_Y - 24} ${n(x + 16)} ${FLOOR_Y}Z` }));
    beavers.append(el("path", { class: "yv-sticks", d: `M${n(x - 10)} ${FLOOR_Y - 6}L${n(x + 9)} ${FLOOR_Y - 9}M${n(x - 7)} ${FLOOR_Y - 12}L${n(x + 6)} ${FLOOR_Y - 14}` }));
  }

  // ----- בעלי חיים -----
  const animals = q(svg, ".yv-animals");
  animals.replaceChildren();
  const elk = Math.round(view.E / PER_ELK);
  const fear = clamp01(view.fear || 0);
  const face = ([x, y]) => [x, y, x < RIVER_X];   // כל בעלי החיים פונים אל הנהר
  const pair = (fromX, toX, k) => {
    // k מקומות בכל מדרון, לסירוגין שמאל וימין (המדרון הימני הוא תמונת ראי)
    const left = slopeSlots(fromX, toX, k), right = slopeSlots(VIEW_W - fromX, VIEW_W - toX, k);
    return left.flatMap((s, i) => [face(s), face(right[i])]);
  };
  // אילים בגדות: על מישור ההצפה, בין הערבות
  const bankSlots = [];
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -1 : 1, j = Math.floor(i / 2);
    bankSlots.push(face([RIVER_X + side * (ch.half + 30 + j * (plain - 40) / 3), FLOOR_Y]));
  }
  const slopeElk = pair(250, 160, 8);       // אילים במדרון, מהתחתית למעלה
  const onBanks = Math.min(bankSlots.length, Math.round(elk * (1 - fear)));
  const onSlopes = Math.min(slopeElk.length, elk - onBanks);
  const extra = Math.max(0, elk - onBanks - onSlopes);   // אם המדרונות מלאים, חוזרים לגדות
  bankSlots.slice(0, Math.min(bankSlots.length, onBanks + extra)).forEach(([x, y, f]) => animals.append(use("elk", x, y, 48, f)));
  slopeElk.slice(0, onSlopes).forEach(([x, y, f]) => animals.append(use("elk", x, y, 48, f)));

  // ביזונים באמצע המדרון, טורפים בחלק העליון
  if (lv >= 3) {
    const bison = Math.min(4, Math.round(view.Bi / PER_BISON));
    pair(146, 122, 2).slice(0, bison).forEach(([x, y, f]) => animals.append(use("bison", x, y, 54, f)));
  }
  const top = pair(104, 20, 5);
  let u = 0;
  const put = (sym, k, w) => { for (let i = 0; i < k && u < top.length; i++, u++) { const [x, y, f] = top[u]; animals.append(use(sym, x, y, w, f)); } };
  put("wolf", Math.round(view.W / PER_WOLF), 46);
  if (lv >= 3) {
    put("bear", Math.round(view.P / PER_PRED), 48);
    put("coyote", Math.round(view.C / PER_PRED), 40);
  }

  // ----- ציפורי שיר על הערבות ועורבים מעל פגר (רמה 2 ומעלה) -----
  const birds = q(svg, ".yv-birds");
  birds.replaceChildren();
  if (lv >= 2) {
    const song = Math.min(5, Math.round(view.V / 18));
    for (let i = 0; i < song; i++) {
      const side = i % 2 === 0 ? 1 : -1, j = Math.floor(i / 2);
      const x = RIVER_X + side * (ch.half + 16 + j * 2 * (plain - 30) / 5);
      birds.append(use("bird", x, FLOOR_Y - h - 4, 18, side > 0));
    }
    const kills = view.kills || 0;
    if (kills > 0.05) {
      const cx = 790, cy = slopeY(790);
      birds.append(el("path", { class: "yv-carcass", d: `M${cx - 14} ${n(cy)}Q${cx} ${n(cy - 10)} ${cx + 14} ${n(cy)}Z` }));
      const ravens = Math.min(4, Math.max(1, Math.round(kills * 2)));
      for (let i = 0; i < ravens; i++) birds.append(use("raven", cx - 30 + i * 20, n(cy - 40 - (i % 2) * 14), 22));
    }
  }

  // ----- השנה -----
  q(svg, ".yv-year").textContent = String(view.year ?? "");
}

/**
 * המקרא, מחוץ לציור (HTML), כדי שיהיה קריא גם במסך צר.
 * מחזיר שורות [סמל, טקסט]. הסמלים זמינים ב-<use href="#yv-…"> אחרי setupValley.
 */
export function legendRows(level) {
  const rows = [["elk", "כל איל = 1,000 אילים"], ["wolf", "כל זאב = 10 זאבים"]];
  if (level >= 3) rows.push(["bison", "כל ביזון = 25 במדד"], ["bear", "כל דוב או פומה = 25 במדד"], ["coyote", "כל קויוט = 25 במדד"]);
  return rows;
}

/** מצייר את המקרא לתוך אלמנט HTML */
export function drawLegend(box, level) {
  box.replaceChildren();
  for (const [sym, text] of legendRows(level)) {
    const item = document.createElement("span");
    item.className = "yv-key";
    item.innerHTML = `<svg viewBox="0 0 44 33" aria-hidden="true" focusable="false"><use href="#yv-${sym}" width="44" height="33"/></svg>`;
    item.append(text);
    box.append(item);
  }
}
