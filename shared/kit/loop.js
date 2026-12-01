// =========================================================
// loop.js – לולאת האנימציה
// הלולאה רצה רק כשההדמיה נראית על המסך והלשונית פתוחה.
// כך היא לא מעמיסה על מחשב נייד חלש.
// =========================================================

const calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

/** true אם במחשב מוגדר "צמצום תנועה". מתעדכן גם אם ההגדרה משתנה באמצע */
export const reducedMotion = () => calmQuery.matches;

/** tick(dt) נקרא בכל פריים. dt = כמה שניות עברו מהפריים הקודם */
export function createLoop(host, tick) {
  const canObserve = "IntersectionObserver" in window;
  let visible = !canObserve;
  let raf = 0;
  let last = 0;

  function frame(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    raf = requestAnimationFrame(frame);
    tick(dt);
  }
  function update() {
    const shouldRun = visible && !document.hidden;
    if (shouldRun && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  if (canObserve) {
    new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      update();
    }).observe(host);
  }
  document.addEventListener("visibilitychange", update);
  update();
}
