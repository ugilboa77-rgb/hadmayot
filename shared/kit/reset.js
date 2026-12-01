// =========================================================
// reset.js – כפתור "איפוס"
// מחזיר את הפקדים להתחלה. המדידות שנרשמו לא נמחקות.
// =========================================================

import { icon } from "./icons.js";

export function setupReset(button, onReset, live) {
  button.innerHTML = `${icon("reset")}<span>איפוס</span>`;
  button.addEventListener("click", () => {
    onReset();
    live?.say("ההדמיה חזרה להגדרות ההתחלה.", 0);
  });
}
