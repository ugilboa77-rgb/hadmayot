// =========================================================
// foodweb.js – רשת המזון (לשונית ליד העמק, רמה 2 ומעלה)
//
// צמתים קבועים: טורפים למעלה, אוכלי עשב באמצע, צמחים ומים למטה.
// עובי החץ = עוצמת ההשפעה בשנה הנוכחית, מחושבת מהמודל
// (ביחס לעוצמה הגדולה ביותר של אותו קשר בהרצות הייחוס). כלומר, העובי משווה את הקשר
// לעצמו בשנים אחרות, ולא לחצים אחרים.
// על כל חץ גם סימן: "+" (מגדיל) או "−" (מקטין).
// "נוף של פחד" הוא לא חץ בין שני צמתים: קו מקווקו מהזאבים אל החץ אילים → ערבות, עם התווית "פחד".
// הזאבים לא אוכלים ערבות. הם משנים את הקשר בין האילים לערבות. הקו מוצג רק כשבמודל יש פחד (phi > 0).
// לחיצה על חץ (או Enter) מציגה משפט אחד: מה המודל מניח. בלי פרשנות על התוצאה.
//
//   const web = createFoodWeb(svg, infoBox, refRuns, p);
//   web.update(s, level, narrow, pNow)   pNow: הפרמטרים של ההרצה עכשיו (רמה 4: מודל והנחות)
//   web.update(state, level);
// =========================================================
const NS = "http://www.w3.org/2000/svg";
const safe = (a, b) => (b > 0 ? a / b : 0);

// ----- הצמתים: מקום בציור (viewBox 960×490), שם, ומאיזו רמה -----
const NODES = {
  W:  { x: 480, y: 62,  name: "זאבים", level: 1 },
  P:  { x: 170, y: 62,  name: "דובים ופומות", level: 3 },
  C:  { x: 790, y: 62,  name: "קויוטים", level: 3 },
  E:  { x: 480, y: 240, name: "אילים", level: 1 },
  Bi: { x: 170, y: 240, name: "ביזונים", level: 3 },
  B:  { x: 790, y: 240, name: "בונים", level: 2 },
  V:  { x: 330, y: 420, name: "ערבות", level: 1 },
  G:  { x: 700, y: 420, name: "מי תהום", level: 2 },
};
let NODE_W = 160, NODE_H = 52;   // גודל הצומת. במסך צר גדול יותר (narrow), כדי שהשם יהיה קריא
const SIZES = { wide: [160, 52], narrow: [262, 80] };

// ----- הקשרים. f(s, p) = העוצמה בשנה הזו. bend: כמה החץ מתעקל (כדי לא לעבור דרך צומת) -----
export const LINKS = [
  { from: "W", to: "E", sign: -1, bend: -50, level: 1,
    f: (s, p) => p.aW * s.W * safe(s.E, s.E + p.hE),
    text: "במודל, זאבים טורפים אילים. כשיש מעט אילים, כל זאב מצליח לטרוף פחות." },
  { from: "E", to: "W", sign: +1, bend: -50, level: 1,
    f: (s, p) => (s.W > 0 ? Math.min(p.cW * s.E, p.Wmax) : 0),
    text: "במודל, הזאבים צריכים אילים למזון. כשיש פחות אילים, העמק יכול להאכיל פחות זאבים." },
  // הסימן קרוב לתחילת החץ (badgeT), כי קו הפחד מגיע לחץ הזה קרוב יותר לערבות
  { from: "E", to: "V", sign: -1, bend: 0, badgeT: 0.28, level: 1,
    f: (s, p) => p.b * s.E * (1 - p.phi * safe(s.W, s.W + p.W50)) * safe(s.V, s.V + p.kV),
    text: "במודל, אילים אוכלים ערבות בגדות. ככל שיותר אילים רועים בגדות, נאכלות יותר ערבות." },
  // "נוף של פחד": מהזאבים אל החץ אילים → ערבות (on), בנקודה onT עליו. הקו עוקף את "אילים" משמאל (via)
  { from: "W", on: ["E", "V"], onT: 0.64, tag: "פחד", via: [250, 200], viaNarrow: [255, 175], badgeT: 0.45, level: 1,
    f: (s, p) => p.b * s.E * p.phi * safe(s.W, s.W + p.W50) * safe(s.V, s.V + p.kV),
    text: "במודל, כשיש זאבים, חלק מהאילים מתרחקים מהגדות (״נוף של פחד״), ולכן רועים שם פחות ערבות. הזאבים לא אוכלים ערבות: הם משנים את הקשר בין האילים לערבות." },
  { from: "V", to: "B", sign: +1, bend: 0, level: 2,
    f: (s, p) => (s.beaversOn ? p.KB * s.V / 100 : 0),
    text: "במודל, בונים צריכים ערבות למזון ולבנייה. כשיש פחות ערבות, יש מקום לפחות מושבות בונים." },
  { from: "B", to: "G", sign: +1, bend: 0, level: 2,
    f: (s, p) => p.u * s.B / p.Bmax,
    text: "במודל, סכרי בונים עוצרים מים ומעלים את מי התהום. בלי בונים, מי התהום יורדים לאט." },
  { from: "G", to: "V", sign: +1, bend: 0, level: 2,
    f: (s) => s.G,
    text: "במודל, הערבות צריכות מי תהום. כשמי התהום נמוכים, הערבות לא יכולות לכסות הרבה מהגדות." },
  // הסימנים של שני החצים האלה רחוקים מקו הפחד, שחוצה אותם
  { from: "P", to: "E", sign: -1, bend: 0, badgeT: 0.35, level: 3,
    f: (s, p) => p.aP * s.P * s.E,
    text: "במודל, גם דובים ופומות טורפים אילים." },
  { from: "Bi", to: "V", sign: -1, bend: 0, level: 3,
    f: (s, p) => p.b * p.beta * s.Bi * safe(s.V, s.V + p.kV),
    text: "במודל, ביזונים אוכלים מעט ערבות בגדות." },
  { from: "E", to: "Bi", sign: -1, bend: 0, badgeT: 0.75, level: 3,
    f: (s, p) => p.KBiE * safe(s.E, p.KE),
    text: "במודל, אילים וביזונים אוכלים את אותו עשב. כשיש יותר אילים, יש מקום לפחות ביזונים." },
  { from: "W", to: "C", sign: -1, bend: 0, level: 3,
    f: (s, p) => p.q * s.W * s.C,
    text: "במודל, זאבים הורגים קויוטים." },
];

const MIN_W = 1.5, MAX_W = 13;   // עובי החץ בפיקסלים של הציור (חלש עד חזק)

const el = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

/** נקודה על קצה המלבן של צומת, בכיוון הנקודה (tx, ty) */
function edge(node, tx, ty, gap = 6) {
  const dx = tx - node.x, dy = ty - node.y;
  const sx = (NODE_W / 2 + gap) / Math.abs(dx || 1e-9), sy = (NODE_H / 2 + gap) / Math.abs(dy || 1e-9);
  const k = Math.min(sx, sy);
  return [node.x + dx * k, node.y + dy * k];
}

const qpoint = (p0, c, p1, t) => {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * t * u * c[0] + t * t * p1[0], u * u * p0[1] + 2 * t * u * c[1] + t * t * p1[1]];
};

/** הנתיב של חץ: ישר, או מעוקל (bend בניצב לקו, או נקודת ביניים via) */
function geometry(link) {
  if (link.on) return geometryOn(link);
  const a = NODES[link.from], b = NODES[link.to];
  let cx, cy;
  if (link.via) [cx, cy] = link.via;
  else {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    cx = mx - (b.y - a.y) / len * link.bend;
    cy = my + (b.x - a.x) / len * link.bend;
  }
  const p0 = edge(a, cx, cy), p1 = edge(b, cx, cy, 12);
  // נקודה על העקומה (באמצע, או ב-badgeT) לסימן + / −
  const t = link.badgeT ?? 0.5, u = 1 - t;
  const mid = [u * u * p0[0] + 2 * t * u * cx + t * t * p1[0], u * u * p0[1] + 2 * t * u * cy + t * t * p1[1]];
  return { d: `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`, mid, p0, c: [cx, cy], p1 };
}

/** קו שמגיע אל חץ אחר (נוף של פחד): הסוף שלו נקודה על החץ link.on, קצת לפניה */
function geometryOn(link) {
  const target = LINKS.find((l) => l.from === link.on[0] && l.to === link.on[1]);
  const g = geometry(target);
  const end = qpoint(g.p0, g.c, g.p1, link.onT);
  // במסך צר הצמתים רחבים, והקו עובר ברווח הצר בין "ביזונים" ל"אילים"
  const c = NODE_W > SIZES.wide[0] && link.viaNarrow ? link.viaNarrow : link.via;
  const p0 = edge(NODES[link.from], c[0], c[1]);
  // עוצרים 16 יחידות לפני החץ, כדי שראש החץ ייגע בו בלי להסתיר אותו
  const len = Math.hypot(end[0] - c[0], end[1] - c[1]) || 1;
  const p1 = [end[0] - (end[0] - c[0]) / len * 16, end[1] - (end[1] - c[1]) / len * 16];
  const mid = qpoint(p0, c, p1, link.badgeT ?? 0.5);
  return { d: `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}Q${c[0]} ${c[1]} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`, mid, p0, c, p1 };
}

export function createFoodWeb(svg, info, refRuns, p) {
  // הייחוס: העוצמה הגדולה ביותר של כל קשר, בהרצות הייחוס (קבוע, לא תלוי בהרצה של התלמיד)
  // להרצת ייחוס אפשר לצרף p משלה (למשל המודלים של רמה 4)
  const ref = LINKS.map((l) => Math.max(1e-9, ...refRuns.flatMap((r) => r.states.map((s) => l.f(s, r.p || p)))));
  const intro = "לחצו על חץ כדי לקרוא מה המודל מניח על הקשר.";

  svg.setAttribute("viewBox", "0 0 960 490");
  svg.innerHTML = `
    <defs>
      <marker id="fw-head" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.5" markerHeight="4.5" markerUnits="strokeWidth" orient="auto-start-reverse">
        <path d="M0 0L10 5L0 10Z" class="fw-headpath"/>
      </marker>
    </defs>
    <rect class="yv-paper" width="960" height="490"/>
    <g class="fw-bands">
      <text x="940" y="22">טורפים</text>
      <text x="940" y="200">אוכלי עשב</text>
      <text x="940" y="380">צמחים ומים</text>
    </g>
    <g class="fw-links"></g>
    <g class="fw-nodes"></g>`;
  const linksG = svg.querySelector(".fw-links"), nodesG = svg.querySelector(".fw-nodes");
  // במסך צר החצים קטנים מדי ללחיצה, ולכן יש גם רשימה של הקשרים ככפתורים (ה-CSS מציג אותה רק שם)
  const list = document.createElement("ul");
  list.className = "fw-list";
  list.setAttribute("aria-label", "הקשרים ברשת המזון");
  svg.after(list);

  const parts = LINKS.map((link, i) => {
    const g = el("g", { class: "fw-link", tabindex: "0", role: "button" });
    const hit = el("path", { class: "fw-hit" });
    const line = el("path", { class: link.on ? "fw-line fw-dashed" : "fw-line", "marker-end": "url(#fw-head)" });
    const badge = el("g", { class: link.tag ? "fw-badge fw-tag" : "fw-badge" });
    if (link.tag) badge.append(el("rect", { x: -34, y: -17, width: 68, height: 34, rx: 17 }));
    else badge.append(el("circle", { r: 15 }));
    const t = el("text", { y: 7 });
    t.textContent = link.tag || (link.sign > 0 ? "+" : "−");
    badge.append(t);
    g.append(hit, line, badge);
    const name = link.on
      ? `נוף של פחד: ההשפעה של ${NODES[link.from].name} על הקשר בין ${NODES[link.on[0]].name} ל${NODES[link.on[1]].name}`
      : `ההשפעה של ${NODES[link.from].name} על ${NODES[link.to].name}, סימן ${link.sign > 0 ? "פלוס" : "מינוס"}`;
    g.setAttribute("aria-label", name);
    const short = link.on
      ? `${link.tag}: ${NODES[link.from].name} ← (${NODES[link.on[0]].name} ← ${NODES[link.on[1]].name})`
      : `${NODES[link.from].name} ← ${NODES[link.to].name} (${link.sign > 0 ? "+" : "−"})`;
    const item = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn fw-item";
    btn.textContent = short;
    item.append(btn);
    list.append(item);
    const choose = () => {
      parts.forEach((q) => q.g.classList.toggle("is-chosen", q === parts[i]));
      parts.forEach((q) => q.btn.setAttribute("aria-pressed", String(q === parts[i])));
      info.textContent = `${short}: ${link.text}`;
    };
    g.addEventListener("click", choose);
    btn.addEventListener("click", choose);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } });
    linksG.append(g);
    return { g, line, hit, badge, link, item, btn };
  });

  const nodeParts = Object.entries(NODES).map(([key, n]) => {
    const g = el("g", { class: `fw-node fw-${key}`, transform: `translate(${n.x} ${n.y})` });
    const rect = el("rect", { rx: 10 });
    g.append(rect);
    const t = el("text", { y: 9 });
    t.textContent = n.name;
    g.append(t);
    nodesG.append(g);
    return { g, n, rect, t };
  });

  /** מיקום החצים וגודל הצמתים, לפי רוחב המסך */
  let size = "";
  function layout(narrow) {
    const want = narrow ? "narrow" : "wide";
    if (want === size) return;
    size = want;
    [NODE_W, NODE_H] = SIZES[size];
    nodeParts.forEach(({ rect, t }) => {
      rect.setAttribute("x", -NODE_W / 2); rect.setAttribute("y", -NODE_H / 2);
      rect.setAttribute("width", NODE_W); rect.setAttribute("height", NODE_H);
      t.setAttribute("y", narrow ? 13 : 9);
    });
    parts.forEach(({ line, hit, badge, link }) => {
      const { d, mid } = geometry(link);
      line.setAttribute("d", d); hit.setAttribute("d", d);
      badge.setAttribute("transform", `translate(${mid[0].toFixed(1)} ${mid[1].toFixed(1)})`);
      // במסך צר אין מקום לתווית "פחד" בין הצמתים. הקו נשאר מקווקו, והמקרא והרשימה מסבירים אותו
      badge.toggleAttribute("hidden", !!link.tag && narrow);
    });
  }
  layout(false);

  info.textContent = intro;
  let lastLevel = 0;

  return {
    update(s, level, narrow = false, pNow = p) {
      layout(narrow);
      if (level !== lastLevel) {
        lastLevel = level;
        info.textContent = intro;
        parts.forEach((q) => { q.g.classList.remove("is-chosen"); q.btn.setAttribute("aria-pressed", "false"); });
      }
      nodeParts.forEach(({ g, n }) => g.toggleAttribute("hidden", n.level > level));
      parts.forEach(({ g, line, link, item, btn }, i) => {
        const ends = link.on ? [link.from, ...link.on] : [link.from, link.to];
        // קו הפחד רק כשבמודל יש פחד (במודל הטריפה phi = 0, או אם התלמיד הוריד אותו ל-0)
        const shown = link.level <= level && ends.every((k) => NODES[k].level <= level) && (!link.on || pNow.phi > 0);
        g.toggleAttribute("hidden", !shown);
        item.hidden = !shown;
        // קו שהוסתר לא נשאר בחור
        if (!shown && btn.getAttribute("aria-pressed") === "true") { g.classList.remove("is-chosen"); btn.setAttribute("aria-pressed", "false"); info.textContent = intro; }
        const k = Math.max(0, Math.min(1, link.f(s, pNow) / ref[i]));
        line.style.strokeWidth = (MIN_W + (MAX_W - MIN_W) * k).toFixed(1);
        // קשר שאין לו השפעה השנה (למשל אין זאבים): קו דק ומקווקו
        line.classList.toggle("is-zero", k < 0.01);
      });
    },
  };
}
