// =========================================================
// explain.js – שכבת ההסבר: זכוכית מגדלת עם חלקיקי אוויר
//
// שני מצבים:
//   around – "האוויר סביבכם": מספר החלקיקים יחסי ללחץ בחוץ.
//   bag    – "דופן השקית": בצד אחד האוויר הכלוא בשקית (מספר חלקיקים קבוע),
//            ובצד השני האוויר בחוץ. הדופן זזה לפי הנפח של השקית.
// החיצים ליד הדופן: מספר החיצים יחסי לצפיפות, כלומר לכמה פגיעות יש בכל צד.
// בצמצום תנועה החלקיקים עומדים, ורואים רק את הצפיפות ואת החיצים.
// =========================================================

// ----- מספרים שאפשר לשנות -----
export const LENS_R = 95;     // רדיוס הזכוכית המגדלת, ביחידות של הציור
const N_FULL = 40;            // מספר החלקיקים בכל העיגול, בלחץ של גובה פני הים
const DOT_R = 3.6;            // רדיוס של חלקיק
const SPEED = 70;             // מהירות החלקיקים, ביחידות ציור לשנייה
const ARROWS_AT_SEA = 5;      // מספר החיצים בכל צד, בלחץ של גובה פני הים
const MIN_SIDE = 0.12;        // הצד הקטן ביותר של השקית, כחלק מהעיגול
const MAX_SIDE = 0.85;

const SVG = "http://www.w3.org/2000/svg";
const R = LENS_R;
const el = (parent, tag, attrs = {}) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.append(e);
  return e;
};

/** השטח של העיגול מימין לקו x = d, כחלק מכל העיגול */
const rightShare = (d) => (R * R * Math.acos(d / R) - d * Math.sqrt(R * R - d * d)) / (Math.PI * R * R);
/** איפה לשים את הדופן, כך שלצד הימני יהיה חלק share מהעיגול */
function wallAt(share) {
  let lo = -R, hi = R;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (rightShare(mid) > share) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

const sideShare = (bagV) => Math.max(MIN_SIDE, Math.min(MAX_SIDE, bagV / 2));

/** כמה חלקיקים יש בזכוכית המגדלת. גם להודעות לקורא מסך */
export function lensCounts(mode, { outside, sealed, bagV }) {
  if (mode === "around") return { out: Math.round(N_FULL * outside), in: 0 };
  return {
    in: Math.round(N_FULL * sealed * 0.5), // בנפח 1 השקית ממלאת חצי עיגול
    out: Math.round(N_FULL * outside * (1 - sideShare(bagV))),
  };
}

/**
 * host – קבוצה ב-SVG. הזכוכית מצוירת סביב הנקודה 0,0
 * id   – קידומת ל-id של clipPath
 */
export function createLens(host, id = "lens") {
  host.classList.add("lens");
  el(host, "circle", { class: "lens-bg", r: R });
  const clip = el(host, "clipPath", { id: `${id}-clip` });
  el(clip, "circle", { r: R - 1 });
  const inner = el(host, "g", { "clip-path": `url(#${id}-clip)` });
  const bagSide = el(inner, "rect", { class: "lens-bag-side", y: -R, height: 2 * R });
  const dots = el(inner, "g", { class: "lens-dots" });
  const wall = el(inner, "path", { class: "lens-wall" });
  const arrows = el(inner, "g", { class: "lens-arrows" });
  const sideIn = el(inner, "text", { class: "lens-side", y: 8 });
  sideIn.textContent = "בפנים";
  const sideOut = el(inner, "text", { class: "lens-side", y: 8 });
  sideOut.textContent = "בחוץ";
  el(host, "circle", { class: "lens-ring", r: R });
  const message = el(host, "text", { class: "lens-msg" }); // הודעה במקום החלקיקים, למשל כשאין שקית
  const caption = el(host, "text", { class: "lens-caption", y: -R - 14 });

  let mode = "around";
  let wallX = 0;          // מיקום הדופן. הצד הימני הוא בתוך השקית
  let particles = [];     // { x, y, vx, vy, side: "out" | "in", node }

  const inRegion = (x, y, side) => {
    if (x * x + y * y > (R - DOT_R - 1) ** 2) return false;
    if (mode !== "bag") return true;
    return side === "in" ? x > wallX + DOT_R + 1 : x < wallX - DOT_R - 1;
  };

  function addParticle(side) {
    let x = 0, y = 0;
    for (let t = 0; t < 30; t++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * (R - DOT_R - 2);
      x = r * Math.cos(a); y = r * Math.sin(a);
      if (!inRegion(x, y, side)) continue;
      if (particles.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > (2 * DOT_R + 1) ** 2)) break;
    }
    if (mode === "bag") {
      // אם לא נמצא מקום בצד הנכון, דוחפים את החלקיק לתוך הצד שלו
      if (side === "in" && x <= wallX + DOT_R + 1) x = Math.min(R - DOT_R - 2, wallX + DOT_R + 2);
      if (side === "out" && x >= wallX - DOT_R - 1) x = Math.max(-R + DOT_R + 2, wallX - DOT_R - 2);
    }
    const a = Math.random() * Math.PI * 2;
    const node = el(dots, "circle", { class: side === "in" ? "lens-dot is-in" : "lens-dot", r: DOT_R });
    particles.push({ x, y, vx: SPEED * Math.cos(a), vy: SPEED * Math.sin(a), side, node });
  }

  function setCount(side, n) {
    const mine = particles.filter((p) => p.side === side);
    for (let i = mine.length; i < n; i++) addParticle(side);
    for (let i = n; i < mine.length; i++) {
      mine[i].node.remove();
      particles.splice(particles.indexOf(mine[i]), 1);
    }
  }

  function drawArrows(inDensity, outDensity) {
    arrows.innerHTML = "";
    if (mode !== "bag") return;
    const half = Math.sqrt(Math.max(0, R * R - wallX * wallX)) - 12; // חצי מאורך הדופן בתוך העיגול
    const one = (count, dir) => {
      for (let i = 0; i < count; i++) {
        const yy = count === 1 ? 0 : -half + (2 * half * (i + 0.5)) / count;
        const tip = wallX + dir * 3; // החץ פוגע בדופן מהצד שלו
        const tail = tip + dir * 16;
        el(arrows, "path", { class: dir > 0 ? "lens-arrow is-in" : "lens-arrow", d: `M${tail} ${yy}H${tip}M${tip + dir * 6} ${yy - 5}L${tip} ${yy}L${tip + dir * 6} ${yy + 5}` });
      }
    };
    const count = (d) => Math.max(0, Math.min(8, Math.round(ARROWS_AT_SEA * d)));
    one(count(inDensity), 1);
    one(count(outDensity), -1);
  }

  /**
   * outside – הלחץ בחוץ, כחלק מהלחץ בגובה פני הים
   * sealed  – הלחץ שבו השקית נסגרה, כחלק מהלחץ בגובה פני הים
   * bagV    – הנפח של השקית (1 = כמו ברגע הסגירה)
   */
  function update({ outside, sealed, bagV }) {
    const n = lensCounts(mode, { outside, sealed, bagV });
    if (mode === "around") {
      setCount("in", 0);
      setCount("out", n.out);
      draw();
      return;
    }
    const share = sideShare(bagV);
    wallX = wallAt(share);
    const top = Math.sqrt(R * R - wallX * wallX);
    wall.setAttribute("d", `M${wallX.toFixed(1)} ${-top - 2}V${top + 2}`);
    bagSide.setAttribute("x", wallX.toFixed(1));
    bagSide.setAttribute("width", (R - wallX).toFixed(1));
    sideIn.setAttribute("x", ((wallX + R) / 2).toFixed(1));
    sideOut.setAttribute("x", ((wallX - R) / 2).toFixed(1));
    sideIn.style.display = R - wallX > 60 ? "" : "none";
    sideOut.style.display = R + wallX > 60 ? "" : "none";
    // חלקיקים שנשארו בצד הלא נכון אחרי שהדופן זזה
    for (const p of particles) {
      if (p.side === "in" && p.x < wallX + DOT_R) p.x = wallX + DOT_R + 0.5;
      if (p.side === "out" && p.x > wallX - DOT_R) p.x = wallX - DOT_R - 0.5;
    }
    setCount("in", n.in);
    setCount("out", n.out);
    drawArrows(sealed / bagV, outside); // הצפיפות בפנים ובחוץ
    draw();
  }

  /** lines – רשימת שורות, או null כדי להציג שוב את החלקיקים */
  function setMessage(lines) {
    host.classList.toggle("has-msg", Boolean(lines));
    const text = lines ? lines.join("|") : "";
    if (message.dataset.text === text) return;
    message.dataset.text = text;
    message.innerHTML = "";
    (lines || []).forEach((line, i) => {
      const t = el(message, "tspan", { x: 0, dy: i ? "1.25em" : `${(-(lines.length - 1) * 1.25) / 2 + 0.35}em` });
      t.textContent = line;
    });
  }

  function setMode(m) {
    mode = m;
    host.classList.toggle("is-bag", m === "bag");
    caption.textContent = m === "bag" ? "דופן השקית" : "האוויר סביבכם";
    particles.forEach((p) => p.node.remove());
    particles = [];
    arrows.innerHTML = "";
  }

  // ----- תנועה: החלקיקים פוגעים זה בזה, בדופן העיגול ובדופן השקית -----
  function step(dt) {
    const lim = R - DOT_R;
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const d = Math.hypot(p.x, p.y);
      if (d > lim) {
        const nx = p.x / d, ny = p.y / d;
        const dot = p.vx * nx + p.vy * ny;
        if (dot > 0) { p.vx -= 2 * dot * nx; p.vy -= 2 * dot * ny; }
        p.x = nx * lim; p.y = ny * lim;
      }
      if (mode === "bag") {
        if (p.side === "in" && p.x < wallX + DOT_R) { p.x = wallX + DOT_R; p.vx = Math.abs(p.vx); }
        if (p.side === "out" && p.x > wallX - DOT_R) { p.x = wallX - DOT_R; p.vx = -Math.abs(p.vx); }
      }
    }
    // התנגשות בין שני חלקיקים באותו צד: מחליפים את המהירות בכיוון המפגש
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        if (a.side !== b.side) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const dd = dx * dx + dy * dy;
        if (dd === 0 || dd > (2 * DOT_R) ** 2) continue;
        const dist = Math.sqrt(dd), nx = dx / dist, ny = dy / dist;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        a.vx -= rel * nx; a.vy -= rel * ny;
        b.vx += rel * nx; b.vy += rel * ny;
      }
    }
    draw();
  }

  function draw() {
    for (const p of particles) {
      p.node.setAttribute("cx", p.x.toFixed(1));
      p.node.setAttribute("cy", p.y.toFixed(1));
    }
  }

  setMode(mode);
  return { update, setMode, setMessage, step, draw, get mode() { return mode; } };
}
