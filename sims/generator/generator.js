// =========================================================
// generator.js – הדמיית המחולל, גרסה 2
//
// מגנט נמצא בין שני סלילים שמחוברים לנורה. התלמיד משנה:
// מהירות סיבוב (מחוון או גרירה), חוזק המגנט, מספר הליפופים,
// ומה מסתובב (המגנט או הסליל).
// =========================================================

import { createLoop, reducedMotion } from "../../shared/kit/loop.js";
import { createLive } from "../../shared/kit/live.js";
import { createMeter } from "../../shared/kit/meter.js";
import { createSlider } from "../../shared/kit/slider.js";
import { createSegmented } from "../../shared/kit/segmented.js";
import { createMeasurements } from "../../shared/kit/measurements.js";
import { createChart } from "../../shared/kit/chart.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";
import { setupReset } from "../../shared/kit/reset.js";

// ----- הכיול שאודי אישר (ההסבר והטבלה: docs/calibration.md) -----
// מד = מהירות × מגנט × ליפופים ÷ 1000. הכי חזק: 10 × 100 × 100 ÷ 1000 = 100
// לא משנים את המספרים האלה בלי אישור. "מה מסתובב" לא משנה את המד, בכוונה.
const MAX_SPEED = 10;
const MAX_METER = 100;
const MAGNET = { weak: 50, mid: 75, strong: 100 };
const TURNS = { t40: 40, t70: 70, t100: 100 };

// ----- תנועה -----
const TURNS_PER_SEC = 2.2; // כמה סיבובים בשנייה במהירות 10
const SLOW_DOWN = 5;       // כמה מהר הסיבוב נעצר אחרי שעוזבים את הגרירה
const FLICKER_BELOW = 4;   // מתחת למהירות הזו הנורה מהבהבת

// ----- השמות שמופיעים לתלמיד -----
const MAGNET_NAMES = { weak: "חלש", mid: "בינוני", strong: "חזק" };
const MAGNET_DOTS = { weak: 1, mid: 2, strong: 3 }; // נקודות על כל קוטב. זה סימון בלבד, בלי קשר לחישוב
const TURNS_NAMES = { t40: "40", t70: "70", t100: "100" };
const SPIN_NAMES = { magnet: "המגנט", coil: "הסליל" };
const START = { speed: 0, magnet: "mid", turns: "t70", spin: "magnet" };

const $ = (id) => document.getElementById(id);
const sim = $("sim");
const live = createLive(sim);

// ----- מצב התנועה -----
let speed = START.speed; // המהירות המדויקת. בגרירה היא יכולה להיות גם שבר
let direction = 1;       // 1 = עם כיוון השעון, ‎-1 = נגדו
let angle = 0;           // זווית הסיבוב, במעלות
let dragging = false;
let coasting = false;    // אחרי גרירה הסיבוב נעצר לאט

// ----- מד ופקדים -----
const meter = createMeter($("readings"), { label: "מד חשמל", max: MAX_METER, step: 20 });

const speedControl = createSlider($("primary"), {
  label: "מהירות סיבוב", min: 0, max: MAX_SPEED, value: START.speed,
  startLabel: "עומד", endLabel: "מהר מאוד",
  onInput: (value) => {
    coasting = false;
    direction = 1;
    speed = value;
    announce();
  },
});
const magnet = createSegmented($("choices"), {
  label: "חוזק המגנט", options: Object.entries(MAGNET_NAMES), value: START.magnet, onChange: changed,
});
const turns = createSegmented($("choices"), {
  label: "מספר הליפופים", options: Object.entries(TURNS_NAMES), value: START.turns, onChange: changed,
});
const spin = createSegmented($("choices"), {
  label: "מה מסתובב?", options: Object.entries(SPIN_NAMES), value: START.spin, onChange: changed,
});

// המד מחושב תמיד לפי המהירות השלמה שמוצגת ליד המחוון, גם בגרירה.
// כך אותן הגדרות נותנות תמיד אותה תוצאה.
const output = () => Math.round((speedControl.value * MAGNET[magnet.value] * TURNS[turns.value]) / 1000);

function setSpeed(value) {
  speed = value;
  speedControl.set(Math.round(value));
}
function announce() {
  live.say(`מהירות ${speedControl.value} מתוך ${MAX_SPEED}. מד החשמל: ${output()} מתוך ${MAX_METER}.`);
}
function changed() {
  drawParts();
  announce();
}

// ----- ציור לפי הבחירות -----
const uprightInMagnet = [...$("magnet").querySelectorAll("[data-upright]")];
const uprightInCoils = [...$("coils").querySelectorAll("[data-upright]")];

function coilSVG(bands) {
  const step = 64 / bands;
  const width = step * 0.74;
  let wind = "";
  for (let i = 0; i < bands; i++) {
    const x = -32 + step * i + (step - width) / 2;
    wind += `<rect x="${x.toFixed(1)}" y="-62" width="${width.toFixed(1)}" height="124" rx="2.5"/>`;
  }
  return `<rect class="gen-core" x="-34" y="-50" width="68" height="100" rx="4"/><g class="gen-wind">${wind}</g>`;
}

function drawParts() {
  // כל פס נחושת בציור מייצג 10 ליפופים
  const coil = coilSVG(TURNS[turns.value] / 10);
  $("coil-right").innerHTML = coil;
  $("coil-left").innerHTML = coil;

  // כל המגנטים באותו גודל, כדי לא לרמוז שמגנט גדול יותר הוא חזק יותר
  const dots = MAGNET_DOTS[magnet.value];
  let marks = "";
  for (let i = 0; i < dots; i++) {
    const y = (i - (dots - 1) / 2) * 14;
    marks += `<circle cx="-65" cy="${y}" r="4.5"/><circle cx="65" cy="${y}" r="4.5"/>`;
  }
  $("magnet-dots").innerHTML = marks;

  // התווית "מגנט" תמיד ליד המגנט, במקום שהחלק המסתובב לא מגיע אליו
  $("magnet-label").setAttribute("y", spin.value === "magnet" ? -114 : -46);
  // גוררים רק את החלק שמסתובב
  $("grab-magnet").style.display = spin.value === "magnet" ? "" : "none";
  $("grab-coils").style.display = spin.value === "coil" ? "" : "none";
  $("hint").textContent = `סובבו את ${SPIN_NAMES[spin.value]} בגרירה או בעזרת המחוון.`;
}

// ----- כפתורים -----
setupFullscreen($("full"), sim);
setupReset($("reset"), () => {
  dragging = false;
  coasting = false;
  sim.classList.remove("is-dragging");
  direction = 1;
  angle = 0;
  setSpeed(START.speed);
  magnet.set(START.magnet);
  turns.set(START.turns);
  spin.set(START.spin);
  drawParts();
}, live);

// ----- טבלה וגרף: כל צירוף של מגנט וליפופים הוא סדרה -----
const combos = Object.keys(MAGNET).flatMap((m) => Object.keys(TURNS).map((t) => [m, t]));
const seriesOf = (row) => combos.findIndex(([m, t]) => m === row.magnet && t === row.turns);

const chart = createChart($("chart"), {
  x: [
    { key: "speed", label: "מהירות סיבוב", name: "מהירות", max: MAX_SPEED, step: 2 },
    { key: "magnet", label: "חוזק המגנט", categories: Object.entries(MAGNET_NAMES) },
    { key: "turns", label: "מספר ליפופים", categories: Object.entries(TURNS_NAMES) },
  ],
  y: { key: "value", label: "מד חשמל", max: MAX_METER, step: 20 },
  series: combos.map(([m, t]) => `מגנט ${MAGNET_NAMES[m]}, ${TURNS_NAMES[t]} ליפופים`),
  seriesOf,
});
const table = createMeasurements($("table"), {
  title: "המחולל",
  storageKey: "generator", // שונה בכל הדמיה
  caption: "המדידות שלי",
  columns: [
    { key: "speed", label: "מהירות" },
    { key: "magnet", label: "מגנט", format: (v) => MAGNET_NAMES[v] },
    { key: "turns", label: "ליפופים", format: (v) => TURNS_NAMES[v] },
    { key: "spin", label: "מסתובב", format: (v) => SPIN_NAMES[v] },
    { key: "value", label: "מד", result: true },
  ],
  seriesOf,
  live,
  onChange: (rows) => {
    chart.draw(rows);
    $("record-status").textContent = rows.length ? `בטבלה: ${rows.length}` : "";
  },
});

$("record").addEventListener("click", () => {
  const row = table.add({
    speed: speedControl.value,
    magnet: magnet.value,
    turns: turns.value,
    spin: spin.value,
    value: output(),
  });
  $("record-status").textContent = `מדידה ${row.n} נרשמה`;
  live.say(`מדידה ${row.n} נרשמה. מד החשמל: ${row.value}.`, 0);
});

// ----- גרירה בעכבר או באצבע. החלופה בלי גרירה היא המחוון -----
const grab = $("grab");
const center = $("center"); // לא מסתובב, ולכן מודדים ממנו את הזווית
let lastAngle = 0;
let lastMove = 0;

function pointerAngle(e) {
  // המרה מנקודה על המסך לנקודה בציור, סביב מרכז המחולל
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(center.getScreenCTM().inverse());
  return (Math.atan2(p.y, p.x) * 180) / Math.PI;
}

// נגיעה במגנט (או בסלילים, כשהם מסתובבים) מסובבת אותם ולא גוללת את הדף.
// משאר הציור אפשר לגלול כרגיל.
// (touch-action על צורה בתוך SVG לא מספיק: הדפדפן קוטע את הגרירה)
grab.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });

grab.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  grab.setPointerCapture(e.pointerId);
  dragging = true;
  coasting = false;
  lastAngle = pointerAngle(e);
  lastMove = performance.now();
  sim.classList.add("is-dragging");
});
grab.addEventListener("pointermove", (e) => {
  if (!dragging || !e.isPrimary) return;
  const now = performance.now();
  const dt = Math.max(0.008, (now - lastMove) / 1000);
  const a = pointerAngle(e);
  const d = ((a - lastAngle + 540) % 360) - 180; // הדרך הקצרה, גם כשעוברים את 180 מעלות
  lastAngle = a;
  lastMove = now;
  if (!d) return;
  direction = Math.sign(d);
  angle += d;
  const handSpeed = Math.min(MAX_SPEED, (Math.abs(d) / dt / (360 * TURNS_PER_SEC)) * MAX_SPEED);
  setSpeed(speed + (handSpeed - speed) * Math.min(1, dt * 8));
});
grab.addEventListener("lostpointercapture", () => {
  if (!dragging) return;
  dragging = false;
  coasting = true;
  sim.classList.remove("is-dragging");
  announce();
});

// ----- לולאת האנימציה -----
const parts = {
  magnet: $("magnet"), coils: $("coils"), flow: $("flow"), light: $("light"),
  glow: $("glow"), rays: $("rays"), filament: $("filament"),
  grabCoils: $("grab-coils"), arrowMagnet: $("arrow-magnet"), arrowCoil: $("arrow-coil"),
};
let shown = 0; // הערך שהמחוג מראה כרגע, בדרך לערך החדש
let flowOffset = 0;

function rotate(part, labels, degrees) {
  part.setAttribute("transform", `rotate(${degrees.toFixed(1)})`);
  // האותיות והתוויות מסתובבות בכיוון ההפוך, ולכן נשארות ישרות
  labels.forEach((el) => el.setAttribute("transform", `rotate(${(-degrees).toFixed(1)})`));
}

createLoop(sim, (dt) => {
  const calm = reducedMotion();

  if (dragging && performance.now() - lastMove > 120) {
    setSpeed(Math.max(0, speed - dt * 12)); // היד עצרה
  } else if (coasting) {
    setSpeed(Math.max(0, speed - dt * SLOW_DOWN));
    if (speed === 0) {
      coasting = false;
      announce();
    }
  }

  if (!dragging && !calm) angle += direction * (speed / MAX_SPEED) * TURNS_PER_SEC * 360 * dt;
  angle %= 360;
  const magnetSpins = spin.value === "magnet";
  rotate(parts.magnet, uprightInMagnet, magnetSpins ? angle : 0);
  rotate(parts.coils, uprightInCoils, magnetSpins ? 0 : angle);
  rotate(parts.grabCoils, [], magnetSpins ? 0 : angle);

  // המחוג זז בעדינות לערך החדש. בצמצום תנועה הוא קופץ ישר אליו
  const target = output();
  shown = calm || Math.abs(target - shown) < 0.1 ? target : shown + (target - shown) * Math.min(1, dt * 8);
  meter.set(shown);

  // הנורה: ערך גבוה יותר במד = אור חזק יותר. החזקה 0.6 עוזרת לראות גם אור חלש
  let brightness = (shown / MAX_METER) ** 0.6;
  if (!calm && speed > 0 && speed < FLICKER_BELOW) {
    // ההבהוב תלוי בזווית בין המגנט לסליל, ואיטי (פחות מ-2 בשנייה)
    brightness *= 0.3 + 0.7 * Math.abs(Math.sin((angle * Math.PI) / 180));
  }
  parts.light.style.opacity = brightness.toFixed(3);
  parts.glow.style.opacity = (brightness * 0.9).toFixed(3);
  parts.rays.style.opacity = Math.max(0, (brightness - 0.2) / 0.8).toFixed(3);
  parts.filament.classList.toggle("is-on", shown > 0);

  // הזרם בחוטים: ערך גבוה יותר במד = תנועה מהירה יותר. בצמצום תנועה הנקודות עומדות
  if (!calm) flowOffset = (flowOffset - shown * 1.4 * dt) % 20;
  parts.flow.style.strokeDashoffset = flowOffset.toFixed(1);
  parts.flow.style.opacity = shown > 0 ? "1" : "0";

  const showArrow = calm && !dragging && speed > 0;
  parts.arrowMagnet.style.display = showArrow && magnetSpins ? "inline" : "none";
  parts.arrowCoil.style.display = showArrow && !magnetSpins ? "inline" : "none";
  for (const arrow of [parts.arrowMagnet, parts.arrowCoil]) arrow.setAttribute("transform", `scale(${direction} 1)`);
});

drawParts();
