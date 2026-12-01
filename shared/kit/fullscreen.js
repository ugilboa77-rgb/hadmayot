// =========================================================
// fullscreen.js – כפתור "מסך מלא" להקרנה בכיתה
// אם הדפדפן (או האתר המטמיע) לא מאפשר מסך מלא אמיתי,
// ההדמיה מתפרסת על כל החלון. Esc יוצא בשני המצבים.
// =========================================================

import { icon } from "./icons.js";

export function setupFullscreen(button, target) {
  const request = target.requestFullscreen || target.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const current = () => document.fullscreenElement || document.webkitFullscreenElement;
  let blocked = []; // מה שמאחורי ההדמיה כשהיא מתפרסת על החלון

  function render() {
    const pseudo = target.classList.contains("is-pseudo-full");
    const on = pseudo || current() === target;
    target.classList.toggle("is-full", on);
    button.innerHTML = `${icon(on ? "shrink" : "expand")}<span>${on ? "יציאה ממסך מלא" : "מסך מלא"}</span>`;
  }

  function setPseudo(on) {
    target.classList.toggle("is-pseudo-full", on);
    document.documentElement.classList.toggle("has-pseudo-full", on);
    if (on) {
      // מקש Tab לא יעבור לדברים שמוסתרים מאחורי ההדמיה
      for (let el = target; el !== document.body; el = el.parentElement) {
        for (const sibling of el.parentElement.children) {
          if (sibling !== el && !sibling.inert) blocked.push(sibling);
        }
      }
      blocked.forEach((el) => { el.inert = true; });
    } else {
      blocked.forEach((el) => { el.inert = false; });
      blocked = [];
    }
    render();
  }

  button.addEventListener("click", async () => {
    if (current() === target) {
      exit.call(document);
      return;
    }
    if (target.classList.contains("is-pseudo-full")) {
      setPseudo(false);
      return;
    }
    try {
      if (!request) throw new Error("אין תמיכה במסך מלא");
      await request.call(target);
    } catch {
      setPseudo(true);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && target.classList.contains("is-pseudo-full")) setPseudo(false);
  });
  document.addEventListener("fullscreenchange", render);
  document.addEventListener("webkitfullscreenchange", render);
  render();
}
