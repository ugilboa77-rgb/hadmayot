// =========================================================
// live.js – הודעות לקורא מסך (aria-live)
// ההודעה מחכה רגע, כדי שהזזה של מחוון תקריא רק את הערך הסופי.
// ההודעות מתארות מה קורה, ולא מסבירות למה. לא מגלים תשובות.
// =========================================================

/** host צריך להיות בתוך ההדמיה, כדי שההודעות יישמעו גם במסך מלא */
export function createLive(host) {
  const box = document.createElement("p");
  box.className = "visually-hidden";
  box.setAttribute("role", "status");
  host.append(box);
  let timer = 0;
  return {
    say(text, delay = 600) {
      clearTimeout(timer);
      timer = setTimeout(() => {
        // ניקוי ואז כתיבה, כדי שגם הודעה זהה תוקרא שוב
        box.textContent = "";
        timer = setTimeout(() => { box.textContent = text; }, 50);
      }, delay);
    },
  };
}
