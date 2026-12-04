// =========================================================
// stations.js – החיבור: לשוניות המסכים, הכתובת, הטמעה, איפוס ומסך מלא
//
// שני מסכים בעמוד אחד:
//   index.html?screen=1   מסך 1, "מתי?" (ברירת המחדל)
//   index.html?screen=2   מסך 2, "איפה?"
//   ?explain=1            "הצצה פנימה" פתוחה מההתחלה (מסך 1)
// גם בהטמעה: ?embed=1&screen=2
// מה ששייך למסך אחד מסומן ב-data-screen, ומוסתר במסך השני.
// =========================================================
import { setupWhen } from "./screen-when.js";
import { setupWhere } from "./screen-where.js";
import { createLive } from "../../shared/kit/live.js";
import { setupReset } from "../../shared/kit/reset.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";

const $ = (id) => document.getElementById(id);
const sim = $("sim");
const live = createLive(sim);
const params = new URLSearchParams(location.search);

const when = setupWhen({ sim, live, $, startExplain: params.get("explain") === "1" });
const where = setupWhere({ sim, live, $ });
const screens = { 1: when, 2: where };
let screen = params.get("screen") === "2" ? 2 : 1;

// ----- לשוניות -----
const tabs = [$("tab-1"), $("tab-2")];
function setScreen(n, { focus = false, announce = false } = {}) {
  screen = n;
  tabs.forEach((t, i) => {
    const on = i + 1 === n;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll("[data-screen]").forEach((el) => { el.hidden = Number(el.dataset.screen) !== n; });
  // רק המסך הפעיל מריץ אנימציה
  for (const [k, s] of Object.entries(screens)) s.setActive(Number(k) === n);
  $("sim-desc").textContent = screens[n]?.describe() ?? "";
  if (focus) tabs[n - 1].focus();
  if (announce) live.say(n === 1 ? "מסך 1: מתי? באילו תנאים כל תחנה מייצרת חשמל." : "מסך 2: איפה? איפה אפשר לבנות כל תחנה, ומה המחיר במקום הזה.", 0);
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => setScreen(i + 1, { announce: true }));
  t.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      const n = e.key === "Home" ? 1 : e.key === "End" ? 2 : (i + 1) % 2 + 1;
      setScreen(n, { focus: true, announce: true });
    }
  });
});

setupFullscreen($("full"), sim);
// איפוס: רק הפקדים של המסך הפעיל. המדידות לא נמחקות
setupReset($("reset"), () => screens[screen]?.reset(), live);

setScreen(screen);
