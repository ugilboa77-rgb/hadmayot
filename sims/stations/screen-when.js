// =========================================================
// screen-when.js – מסך 1, "מתי?": שלושה פסים, פקדים, מדים, טבלה וגרף
//
// כל פס: מקור ← טורבינה ← מחולל ← מד. שלושת המחוללים זהים ובאותו טור
// (אותה פונקציה מציירת אותם), כי זה הרעיון המרכזי של הציור.
// לא כותבים לתלמיד (גם לא לקורא מסך) שהמחוללים זהים: את זה מגלים.
// החישוב עצמו נמצא ב-model.js. כאן רק הציור והחיבור.
// =========================================================
import * as m from "./model.js";
import { createLoop, reducedMotion } from "../../shared/kit/loop.js";
import { createMeter } from "../../shared/kit/meter.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { createMeasurements } from "../../shared/kit/measurements.js";
import { createChart } from "../../shared/kit/chart.js";

// ----- הגדרות שאפשר לשנות -----
const PITCH_TIME = 0.8;   // כמה שניות לוקח לסובב את הלהבים כך שהקצה פונה לרוח (בסערה)
const TURNS = { wind: 0.5, hydro: 1.1, steam: 1.6 };   // סיבובים בשנייה כשהתחנה ב-100 (רק למראה)
const FLOW_SPEED = 60;                                  // מהירות הזרימה בחוטים ובצינורות (יחידות ציור בשנייה)

// ----- השמות לתלמיד -----
export const NAMES = {
  wind: { calm: "שקט", breeze: "בריזה", strong: "רוח חזקה", storm: "סערה" },
  season: { winter: "חורף גשום", summer: "קיץ יבש" },
  fuel: { yes: "יש דלק", empty: "הדלק נגמר" },
  daytime: { day: "יום", night: "לילה" },
  gate: { closed: "סגור", half: "חצי", open: "פתוח" },
  burner: { off: "כבוי", low: "חלש", high: "חזק" },
};
const LABELS = { wind: "רוח", season: "עונה", fuel: "דלק", daytime: "יום או לילה", gate: "שער הסכר", burner: "המבער" };
export const STATION_NAMES = { wind: "טורבינת רוח", hydro: "תחנה הידרואלקטרית", steam: "תחנה קיטורית" };
const SMOKE_NAMES = ["אין", "מעט", "הרבה"];

const GX = 110, GY = 105;   // מרכז המחולל בכל פס
const TX = 330;             // מרכז הטורבינה בכל פס

// ===== הציור =====
/** המחולל: אותו ציור בשלושת הפסים. בתוכו זכוכית מגדלת עם מגנט וסלילים.
 *  התווית "מחולל" ליד המחולל ומעל קו הקרקע, ומצוירת אחרי הזכוכית המגדלת כדי שהידית לא תסתיר אותה */
function generatorSVG() {
  return `
    <path class="ln-wire" d="M${GX - 44} ${GY}H6"/>
    <path class="ln-current" d="M${GX - 44} ${GY}H6"/>
    <path class="ln-arrowhead ln-current-head" stroke="var(--copper-wire)" d="M20 ${GY - 9}L8 ${GY}L20 ${GY + 9}"/>
    <circle class="ln-gen-body" cx="${GX}" cy="${GY}" r="44"/>
    <circle class="ln-gen-ring" cx="${GX}" cy="${GY}" r="35"/>
    <g class="ln-gen-rotor-g"><path class="ln-gen-rotor" d="M${GX - 26} ${GY}H${GX + 26}M${GX} ${GY - 26}V${GY + 26}"/></g>
    <circle class="ln-gen-hub" cx="${GX}" cy="${GY}" r="7"/>
    <path class="ln-spin" d="M${GX + 30} ${GY - 52}A60 60 0 0 1 ${GX + 56} ${GY - 22}M${GX + 44} ${GY - 24}L${GX + 57} ${GY - 20}L${GX + 60} ${GY - 34}"/>
    <g class="ln-lens-g" hidden>
      <path class="ln-lens-handle" d="M${GX + 46} ${GY + 34}L${GX + 70} ${GY + 58}"/>
      <circle class="ln-lens" cx="${GX}" cy="${GY - 14}" r="64"/>
      <g transform="translate(${GX} ${GY - 14})">
        <rect class="ln-core" x="-52" y="-18" width="14" height="36"/>
        <rect class="ln-core" x="38" y="-18" width="14" height="36"/>
        ${[-14, -7, 0, 7, 14].map((y) => `<rect class="ln-coil" x="-58" y="${y - 3}" width="26" height="6" rx="2"/><rect class="ln-coil" x="32" y="${y - 3}" width="26" height="6" rx="2"/>`).join("")}
        <g class="ln-magnet">
          <rect class="ln-north" x="-30" y="-12" width="30" height="24" rx="3"/>
          <rect class="ln-south" x="0" y="-12" width="30" height="24" rx="3"/>
          <text class="ln-pole" data-upright x="-15" y="7">צ</text>
          <text class="ln-pole" data-upright x="15" y="7">ד</text>
        </g>
      </g>
    </g>
    <text class="ln-label ln-gen-label" x="${GX + 92}" y="${GY + 38}">מחולל</text>`;
}
const shaft = (from) => `<path class="ln-shaft" d="M${from} ${GY}H${GX + 40}"/>`;
const spin = (cx, cy, r) => `<path class="ln-spin" d="M${cx + r * 0.5} ${cy - r}A${r * 1.12} ${r * 1.12} 0 0 1 ${cx + r} ${cy - r * 0.4}M${cx + r - 12} ${cy - r * 0.42}L${cx + r + 1} ${cy - r * 0.38}L${cx + r + 4} ${cy - r * 0.38 - 14}"/>`;

const BLADE = "M0 -6C10 -20 8 -44 0 -60C-6 -44 -9 -20 0 -6Z";
const BRAKE_X = 270;               // הבלם על הציר, בין הטורבינה למחולל
const BL_X = 520, BL_Y = 106;      // הזכוכית המגדלת הקטנה של הלהב ("הצצה פנימה")
function windLaneSVG() {
  const lines = [36, 66, 96, 126].map((y, i) => `
    <g class="ln-wind" data-i="${i}">
      <path class="ln-wind-line" d="M590 ${y}H412"/>
      <path class="ln-arrowhead" stroke="var(--flow-air)" d="M426 ${y - 9}L412 ${y}L426 ${y + 9}"/>
    </g>`).join("");
  return `
    <rect class="ln-grass" x="0" y="152" width="600" height="23"/>
    ${lines}
    ${shaft(TX)}
    <path class="ln-tower" d="M${TX - 7} ${GY}L${TX + 7} ${GY}L${TX + 12} 160L${TX - 12} 160Z"/>
    <g class="ln-rotor" transform="translate(${TX} ${GY})">${[0, 120, 240].map((a) => `<path class="ln-blade" data-a="${a}" transform="rotate(${a})" d="${BLADE}"/>`).join("")}</g>
    <circle class="ln-hub" cx="${TX}" cy="${GY}" r="9"/>
    ${spin(TX, GY, 62)}
    <g class="ln-brake-g" hidden>
      <rect class="ln-brake" x="${BRAKE_X - 9}" y="${GY - 14}" width="18" height="28" rx="4"/>
      <path class="ln-brake-pad" d="M${BRAKE_X - 9} ${GY - 5}H${BRAKE_X + 9}M${BRAKE_X - 9} ${GY + 5}H${BRAKE_X + 9}"/>
      <text class="ln-label" x="${BRAKE_X}" y="${GY - 24}">בלם</text>
    </g>
    ${generatorSVG()}
    <g class="ln-blade-lens-g" hidden>
      <path class="ln-lens-handle ln-lens-handle-s" d="M${BL_X - 26} ${BL_Y + 26}L${BL_X - 42} ${BL_Y + 42}"/>
      <circle class="ln-lens" cx="${BL_X}" cy="${BL_Y}" r="36"/>
      <path class="ln-lens-wind" d="M${BL_X + 30} ${BL_Y - 16}H${BL_X + 14}M${BL_X + 30} ${BL_Y + 16}H${BL_X + 14}"/>
      <path class="ln-lens-wind" d="M${BL_X + 19} ${BL_Y - 21}L${BL_X + 14} ${BL_Y - 16}L${BL_X + 19} ${BL_Y - 11}M${BL_X + 19} ${BL_Y + 11}L${BL_X + 14} ${BL_Y + 16}L${BL_X + 19} ${BL_Y + 21}"/>
      <path class="ln-airfoil" id="w-airfoil" d="M-20 0C-14 -6 8 -6 20 0C8 4 -14 4 -20 0Z" transform="translate(${BL_X - 4} ${BL_Y})"/>
    </g>`;
}

// מאגר: הקרקע גבוהה בצד ימין. גובה המים לפי העונה
const RES_FLOOR = 76, LEVEL = { winter: 20, summer: 48 };   // עומק בקיץ: חצי מהחורף (28 מול 56)
function hydroLaneSVG() {
  const wheel = [0, 60, 120, 180, 240, 300].map((a) => `<path class="ln-wheel-blade" transform="rotate(${a})" d="M0 -6Q14 -14 12 -24"/>`).join("");
  return `
    <path class="ln-ground" d="M0 162L360 162L430 ${RES_FLOOR}L600 ${RES_FLOOR}L600 175L0 175Z"/>
    <rect class="ln-water" id="h-water" x="482" y="20" width="118" height="${RES_FLOOR - 20}"/>
    <path class="ln-water-top" id="h-water-top" d="M482 20H600"/>
    <path class="ln-dam" d="M458 12L480 12L490 ${RES_FLOOR + 2}L446 ${RES_FLOOR + 2}Z"/>
    <path class="ln-pipe" d="M456 66L372 ${GY}H${TX + 24}"/>
    <path class="ln-pipe-in" d="M456 66L372 ${GY}H${TX + 24}"/>
    <path class="ln-flow" id="h-flow" d="M470 66H456L372 ${GY}H${TX + 24}"/>
    <path class="ln-arrowhead ln-flow-head" stroke="var(--flow-water)" d="M${TX + 44} ${GY - 9}L${TX + 32} ${GY}L${TX + 44} ${GY + 9}"/>
    <rect class="ln-gate" id="h-gate" x="460" y="56" width="10" height="20"/>
    <path class="ln-river" d="M${TX} 134V166"/>
    <path class="ln-flow" id="h-out" d="M${TX} 134V166"/>
    ${shaft(TX - 30)}
    <circle class="ln-casing" cx="${TX}" cy="${GY}" r="31"/>
    <circle class="ln-wheel" cx="${TX}" cy="${GY}" r="25"/>
    <g class="ln-rotor" transform="translate(${TX} ${GY})">${wheel}</g>
    ${spin(TX, GY, 36)}
    <text class="ln-label" x="541" y="${RES_FLOOR + 30}">מאגר</text>
    ${generatorSVG()}`;
}

function steamLaneSVG() {
  return `
    <rect class="ln-ground" x="0" y="160" width="600" height="15"/>
    <g class="ln-smoke-g">${[0, 1, 2, 3, 4].map((i) => `<circle class="ln-smoke" data-i="${i}" r="9"/>`).join("")}</g>
    <rect class="ln-chimney" x="484" y="28" width="18" height="50"/>
    <rect class="ln-tank" x="538" y="88" width="54" height="72" rx="8"/>
    <rect class="ln-fuel" id="s-fuel" x="543" y="98" width="44" height="57" rx="4"/>
    <text class="ln-label" id="s-fuel-label" x="565" y="78">דלק</text>
    <path class="ln-wire" style="stroke: var(--metal-dark); stroke-width: 4" d="M538 150H504"/>
    <rect class="ln-boiler" x="430" y="76" width="74" height="62" rx="10"/>
    <g class="ln-flame-g" id="s-flame">
      <path class="ln-flame" d="M448 158C444 148 452 142 450 136C458 142 460 148 466 140C470 148 476 146 478 136C484 144 488 150 484 158Z"/>
      <path class="ln-flame-in" d="M456 158C454 152 460 149 460 145C464 150 468 150 470 146C474 151 476 154 474 158Z"/>
    </g>
    <path class="ln-pipe" style="stroke-width: 14" d="M430 92H388V${GY}H${TX + 28}"/>
    <path class="ln-pipe-in" style="stroke-width: 9" d="M430 92H388V${GY}H${TX + 28}"/>
    <path class="ln-steam" id="s-steam" d="M430 92H388V${GY}H${TX + 28}"/>
    <path class="ln-arrowhead ln-steam-head" stroke="var(--flow-steam)" d="M${TX + 46} ${GY - 9}L${TX + 34} ${GY}L${TX + 46} ${GY + 9}"/>
    ${shaft(TX - 26)}
    <path class="ln-casing" d="M${TX + 28} ${GY - 18}L${TX + 28} ${GY + 18}L${TX - 26} ${GY + 30}L${TX - 26} ${GY - 30}Z"/>
    <g class="ln-rotor" transform="translate(${TX} ${GY})"><path class="ln-gen-rotor" d="M-18 0H18M0 -18V18M-13 -13L13 13M13 -13L-13 13"/></g>
    ${spin(TX, GY, 38)}
    ${generatorSVG()}`;
}

function skySVG() {
  const stars = [[40, 12], [110, 28], [180, 10], [260, 22], [330, 8], [400, 30], [470, 14], [530, 26], [80, 34], [300, 34]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8"/>`).join("");
  return `
    <rect class="sky-day" width="600" height="44"/>
    <rect class="sky-night" width="600" height="44"/>
    <g class="stars">${stars}</g>
    <circle class="sun" cx="560" cy="22" r="13"/>
    <path class="moon" d="M565 9A14 14 0 1 0 572 33A11 11 0 1 1 565 9Z"/>`;
}

// ===== המסך =====
export function setupWhen({ sim, live, $, startExplain = false }) {
  const stage = $("when-stage");
  $("sky").innerHTML = skySVG();
  const lanes = {
    wind: $("lane-wind").querySelector("svg"),
    hydro: $("lane-hydro").querySelector("svg"),
    steam: $("lane-steam").querySelector("svg"),
  };
  lanes.wind.innerHTML = windLaneSVG();
  lanes.hydro.innerHTML = hydroLaneSVG();
  lanes.steam.innerHTML = steamLaneSVG();

  const meters = {};
  for (const k of m.STATIONS) {
    meters[k] = createMeter($(`lane-${k}`).querySelector(".st-meter"), { label: "כמה מהיכולת שלה", max: 100, step: 25 });
  }

  // ----- הפקדים -----
  const state = { ...m.WHEN_START };
  const controls = {};
  for (const key of Object.keys(m.OPTIONS)) {
    controls[key] = createSegmented($(`c-${key}`), {
      label: LABELS[key],
      options: m.OPTIONS[key].map((v) => [v, NAMES[key][v]]),
      value: state[key],
      onChange: (v) => { state[key] = v; changed(key); },
    });
  }
  // ארבע מילים ארוכות: רשת 2×2 (סעיף 7 במדריך)
  $("c-wind").querySelector(".seg").classList.add("st-grid2");

  let explain = false;
  const explainBtn = $("explain");
  function setExplain(on) {
    explain = on;
    explainBtn.setAttribute("aria-pressed", String(on));
    for (const svg of Object.values(lanes)) svg.querySelector(".ln-lens-g").toggleAttribute("hidden", !on);
    lanes.wind.querySelector(".ln-blade-lens-g").toggleAttribute("hidden", !on);
    $("gen-link").hidden = !on;
  }
  explainBtn.addEventListener("click", () => {
    setExplain(!explain);
    live.say(explain ? "נפתחה זכוכית מגדלת מעל כל מחולל: מגנט שמסתובב בין שני סלילים. בפס הרוח זכוכית מגדלת נוספת מראה להב אחד מהצד." : "הזכוכית המגדלת נסגרה.", 0);
  });

  // ----- מה רואים בכל רגע -----
  let out = m.whenOutputs(state);
  const prev = { ...out };

  /** הציור לפי ההגדרות (לא האנימציה) */
  function render() {
    out = m.whenOutputs(state);
    stage.classList.toggle("is-night", state.daytime === "night");
    $("storm-note").hidden = state.wind !== "storm";

    // רוח: כמה קווי רוח רואים (שקט: אין). בסערה הלהבים עומדים
    const lines = { calm: [], breeze: ["0", "2"], strong: ["0", "1", "2"], storm: ["0", "1", "2", "3"] }[state.wind];
    lanes.wind.querySelectorAll(".ln-wind").forEach((g) => g.toggleAttribute("hidden", !lines.includes(g.dataset.i)));

    // מים: גובה המים, השער והזרם
    const level = LEVEL[state.season];
    const w = lanes.hydro.querySelector("#h-water");
    w.setAttribute("y", level);
    w.setAttribute("height", RES_FLOOR - level);
    lanes.hydro.querySelector("#h-water-top").setAttribute("d", `M482 ${level}H600`);
    const g = lanes.hydro.querySelector("#h-gate");
    g.setAttribute("height", { closed: 20, half: 10, open: 0 }[state.gate]);
    g.toggleAttribute("hidden", state.gate === "open");
    const wide = { closed: 0, half: 5, open: 10 }[state.gate];
    for (const id of ["#h-flow", "#h-out"]) {
      const f = lanes.hydro.querySelector(id);
      f.toggleAttribute("hidden", out.hydro === 0);
      f.style.strokeWidth = wide;
    }
    lanes.hydro.querySelector(".ln-flow-head").toggleAttribute("hidden", out.hydro === 0);

    // קיטור: דלק, להבה, קיטור ועשן
    const fuel = state.fuel === "yes";
    lanes.steam.querySelector("#s-fuel").toggleAttribute("hidden", !fuel);
    lanes.steam.querySelector("#s-fuel-label").textContent = fuel ? "דלק" : "ריק";
    const flame = lanes.steam.querySelector("#s-flame");
    flame.toggleAttribute("hidden", out.steam === 0);
    flame.setAttribute("transform", out.steam === 100 ? "translate(466 158) scale(1.35) translate(-466 -158)" : "");
    const steam = lanes.steam.querySelector("#s-steam");
    steam.toggleAttribute("hidden", out.steam === 0);
    steam.style.strokeWidth = out.steam === 100 ? 6 : 3.5;
    lanes.steam.querySelector(".ln-steam-head").toggleAttribute("hidden", out.steam === 0);
    const puffs = [0, 2, 5][out.smoke];
    lanes.steam.querySelectorAll(".ln-smoke").forEach((c) => c.toggleAttribute("hidden", Number(c.dataset.i) >= puffs));

    // זרם בחוט של כל מחולל
    for (const k of m.STATIONS) {
      lanes[k].querySelector(".ln-current").toggleAttribute("hidden", out[k] === 0);
      lanes[k].querySelector(".ln-current-head").toggleAttribute("hidden", out[k] === 0);
    }
  }

  /** משפט לקורא המסך: מה קרה, בלי הסבר */
  function changed(key) {
    render();
    const msgs = [`${LABELS[key]}: ${NAMES[key][state[key]]}.`];
    for (const k of m.STATIONS) {
      if (prev[k] > 0 && out[k] === 0) msgs.push(`${STATION_NAMES[k]} הפסיקה לייצר חשמל.`);
      else if (prev[k] === 0 && out[k] > 0) msgs.push(`${STATION_NAMES[k]} התחילה לייצר חשמל.`);
    }
    if (key === "wind" && state.wind === "storm") msgs.push("הלהבים הסתובבו כך שהקצה פונה לרוח, והבלם עצר את הטורבינה.");
    msgs.push(`המדים: רוח ${out.wind}, מים ${out.hydro}, קיטור ${out.steam}. עשן: ${SMOKE_NAMES[out.smoke]}.`);
    Object.assign(prev, out);
    live.say(msgs.join(" "));
  }

  // ----- אנימציה -----
  let active = true;
  const angle = { wind: 0, hydro: 0, steam: 0 };
  const shown = { wind: 0, hydro: 0, steam: 0 };
  let flowOffset = 0, windOffset = 0, smokeT = 0;
  // בסערה: 0 הלהבים פונים לרוח · 1 הקצה פונה לרוח, והבלם עוצר
  let pitch = state.wind === "storm" ? 1 : 0;
  const blades = [...lanes.wind.querySelectorAll(".ln-blade")];
  const airfoil = lanes.wind.querySelector("#w-airfoil");
  const brake = lanes.wind.querySelector(".ln-brake-g");
  function drawPitch() {
    // מבט מלפנים: להב שמסתובב על הציר הארוך שלו נראה צר יותר
    const k = (1 - 0.8 * pitch).toFixed(3);
    blades.forEach((b) => b.setAttribute("transform", `rotate(${b.dataset.a}) scale(${k} 1)`));
    // בזכוכית המגדלת: חתך של להב. ברוח רגילה הצד הרחב פונה לרוח, בסערה הקצה
    airfoil.setAttribute("transform", `translate(${BL_X - 4} ${BL_Y}) rotate(${(70 * (1 - pitch)).toFixed(1)})`);
    brake.toggleAttribute("hidden", pitch < 0.98);
  }
  const pivot = { wind: [TX, GY], hydro: [TX, GY], steam: [TX, GY] };
  const parts = Object.fromEntries(m.STATIONS.map((k) => [k, {
    rotor: lanes[k].querySelector(".ln-rotor"),
    gen: lanes[k].querySelector(".ln-gen-rotor-g"),
    magnet: lanes[k].querySelector(".ln-magnet"),
    letters: [...lanes[k].querySelectorAll("[data-upright]")],
    spins: [...lanes[k].querySelectorAll(".ln-spin")],
    current: lanes[k].querySelector(".ln-current"),
  }]));
  const flows = [...lanes.hydro.querySelectorAll(".ln-flow"), lanes.steam.querySelector("#s-steam")];
  const windLines = [...lanes.wind.querySelectorAll(".ln-wind-line")];
  const smoke = [...lanes.steam.querySelectorAll(".ln-smoke")];

  function frame(dt) {
    const calm = reducedMotion();
    const pitchTarget = state.wind === "storm" ? 1 : 0;
    if (pitch !== pitchTarget) {
      pitch = calm ? pitchTarget : pitchTarget > pitch ? Math.min(1, pitch + dt / PITCH_TIME) : Math.max(0, pitch - dt / PITCH_TIME);
      drawPitch();
    }
    for (const k of m.STATIONS) {
      const target = out[k];
      shown[k] = calm || Math.abs(target - shown[k]) < 0.2 ? target : shown[k] + (target - shown[k]) * Math.min(1, dt * 6);
      meters[k].set(shown[k]);
      const p = parts[k];
      if (!calm) angle[k] = (angle[k] + (shown[k] / 100) * TURNS[k] * 360 * dt) % 360;
      const [cx, cy] = pivot[k];
      // טורבינת הרוח מסתובבת נגד כיוון השעון (מבט מלפנים), והשאר עם כיוון השעון
      const a = k === "wind" ? -angle[k] : angle[k];
      p.rotor.setAttribute("transform", `translate(${cx} ${cy}) rotate(${a.toFixed(1)})`);
      p.gen.setAttribute("transform", `rotate(${angle[k].toFixed(1)} ${GX} ${GY})`);
      p.magnet.setAttribute("transform", `rotate(${angle[k].toFixed(1)})`);
      // האותיות צ ו-ד נשארות ישרות
      p.letters.forEach((t) => t.setAttribute("transform", `rotate(${(-angle[k]).toFixed(1)} ${t.getAttribute("x")} 0)`));
      // בצמצום תנועה: חץ קבוע מראה שיש סיבוב
      p.spins.forEach((s) => { s.style.display = calm && out[k] > 0 ? "inline" : "none"; });
      p.current.style.strokeDashoffset = calm ? 0 : (flowOffset * (out[k] > 0 ? 1 : 0)).toFixed(1);
    }
    if (!calm) {
      flowOffset = (flowOffset + FLOW_SPEED * dt) % 1000;
      windOffset = (windOffset + { calm: 0, breeze: 60, strong: 130, storm: 230 }[state.wind] * dt) % 600;
      smokeT = (smokeT + dt * (out.smoke === 2 ? 0.5 : 0.3)) % 1;
    }
    flows.forEach((f) => { f.style.strokeDashoffset = (-flowOffset * 0.8).toFixed(1); });
    windLines.forEach((l) => { l.style.strokeDashoffset = (-windOffset).toFixed(1); });
    // העשן עולה מהארובה ונסחף שמאלה. בצמצום תנועה הוא מצויר במקום
    smoke.forEach((c, i) => {
      const t = calm ? i / 5 : (smokeT + i / 5) % 1;
      c.setAttribute("cx", (493 - t * 90).toFixed(1));
      c.setAttribute("cy", (22 - t * 18).toFixed(1));
      c.setAttribute("r", (6 + t * 8 * (out.smoke === 2 ? 1.3 : 1)).toFixed(1));
    });
  }
  createLoop(sim, (dt) => { if (active) frame(dt); });

  // ----- מדידות וגרף -----
  // בטבלה: שורה אחת למדידה, עם כל ההגדרות ושלושת המדים.
  // בגרף: כל שורה הופכת לשלוש נקודות, אחת לכל תחנה (בלי לשנות את chart.js).
  const ok = (names) => (v) => names[v];   // ערך לא מוכר → undefined, ושמירה כזו לא נטענת
  const num = (v) => (Number.isFinite(v) ? String(v) : undefined);
  const KEYS = Object.keys(m.OPTIONS);
  // בגרף כל אפשרות בציר מחולקת לשלושה מקומות צמודים, אחד לכל תחנה (רוח, מים, קיטור משמאל לימין).
  // כך שתי תחנות עם אותו ערך (למשל 50 ו-50) לא מצוירות זו על זו. השם מופיע רק מתחת למקום האמצעי
  // (ה-CSS מסתיר את השניים האחרים), ובפרטים של נקודה הוא נכתב תמיד.
  // בין אפשרות לאפשרות יש שני מקומות ריקים, כדי שיהיה ברור לאיזו אפשרות שייכת כל נקודה.
  const GAP = 2;
  // בגרף שם הציר כבר כתוב ("רוח"), ולכן אפשר "חזקה" במקום "רוח חזקה": השמות לא נוגעים זה בזה ברוחב 360
  const CHART_NAMES = { ...NAMES, wind: { ...NAMES.wind, strong: "חזקה" } };
  const sub = (k) => m.OPTIONS[k].flatMap((v, i) => [
    ...(i ? Array.from({ length: GAP }, (_, j) => [`gap${i}-${j}`, ""]) : []),
    ...m.STATIONS.map((st) => [`${v}|${st}`, CHART_NAMES[k][v]]),
  ]);
  const chart = createChart($("chart-1"), {
    x: KEYS.map((k) => ({ key: k, label: LABELS[k], name: k === "daytime" ? "יום/לילה" : LABELS[k], categories: sub(k) })),
    y: { key: "value", label: "כמה מהיכולת שלה", max: 100, step: 25 },
    series: m.STATIONS.map((k) => STATION_NAMES[k]),
    seriesOf: (p) => m.STATIONS.indexOf(p.station),
  });
  // שש אפשרויות לציר האופקי: רשת 3×2, כדי שלא יישברו
  $("chart-1").querySelector(".chart-axis-picker .seg")?.classList.add("st-grid3");
  const table = createMeasurements($("table-1"), {
    title: "השוואת תחנות כוח: מסך 1, מתי?",
    storageKey: "stations-when",
    caption: "המדידות שלי: מסך 1",
    columns: [
      ...KEYS.map((k) => ({ key: k, label: k === "daytime" ? "יום/לילה" : k === "gate" ? "שער" : k === "burner" ? "מבער" : LABELS[k], format: ok(NAMES[k]) })),
      // הכותרות קצרות, כדי שעשר העמודות ייכנסו. בכרטיס של מסך צר הן מופיעות ליד כל ערך
      { key: "pw", label: "חשמל: רוח", format: num },
      { key: "ph", label: "חשמל: מים", format: num },
      { key: "ps", label: "חשמל: קיטור", format: num },
      { key: "smoke", label: "עשן", format: ok(SMOKE_NAMES) },
    ],
    // לשורה אין סדרה אחת (יש בה שלוש תחנות), ולכן עמודת הסימן מוסתרת ב-CSS
    seriesOf: (row) => (KEYS.every((k) => NAMES[k][row[k]]) ? 0 : -1),
    live,
    onChange: (rows) => {
      chart.draw(rows.flatMap((r) => m.STATIONS.map((st) => ({
        ...r, ...Object.fromEntries(KEYS.map((k) => [k, `${r[k]}|${st}`])),
        station: st, value: r[{ wind: "pw", hydro: "ph", steam: "ps" }[st]],
      }))));
      $("record-status-1").textContent = rows.length ? `בטבלה: ${rows.length}` : "";
    },
  });
  $("record-1").addEventListener("click", () => {
    // המדידה מחושבת מההגדרות, כמו המדים (לא מהמחוג שעדיין זז)
    const o = m.whenOutputs(state);
    const row = table.add({ ...Object.fromEntries(KEYS.map((k) => [k, state[k]])), pw: o.wind, ph: o.hydro, ps: o.steam, smoke: o.smoke });
    $("record-status-1").textContent = `מדידה ${row.n} נרשמה`;
    live.say(`מדידה ${row.n} נרשמה. רוח ${o.wind}, מים ${o.hydro}, קיטור ${o.steam}. עשן: ${SMOKE_NAMES[o.smoke]}.`, 0);
  });

  // ----- איפוס: רק הפקדים של מסך 1, והציור עובר מיד למצב ההתחלה -----
  function reset() {
    Object.assign(state, m.WHEN_START);
    for (const key of Object.keys(controls)) controls[key].set(state[key]);
    setExplain(startExplain);   // כמו בלחץ האוויר: חוזר למצב שבכתובת (?explain=1)
    render();
    Object.assign(prev, out);
    for (const k of m.STATIONS) { shown[k] = out[k]; meters[k].set(out[k]); }
    pitch = 0; drawPitch();
  }

  setExplain(startExplain);
  render();
  drawPitch();
  Object.assign(prev, out);
  return {
    reset,
    setActive(on) { active = on; },
    setExplain,
    state, out: () => out,
    describe: () => "שלושה פסים של תחנות כוח, זה מתחת לזה: טורבינת רוח, תחנה הידרואלקטרית ותחנה קיטורית. בכל פס יש מקור, טורבינה, מחולל ומד שמראה כמה מהיכולת של התחנה היא מייצרת, מ-0 עד 100. משנים את מזג האוויר, העונה, הדלק, יום או לילה, ואת מה שהמפעיל קובע: שער הסכר והמבער.",
  };
}
