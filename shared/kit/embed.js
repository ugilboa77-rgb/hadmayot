// =========================================================
// embed.js – מצב הטמעה
// ‎?embed=1          מציג רק את ההדמיה
// ‎?embed=1&data=1   מציג גם את "רשמו מדידה", הטבלה והגרף
// נטען בתוך <head> כקובץ רגיל (לא module), כדי שהכותרת לא
// תהבהב לרגע לפני שהיא מוסתרת. ההסתרה עצמה ב-sim.css.
// =========================================================
{
  const params = new URLSearchParams(location.search);
  if (params.get("embed") === "1") {
    document.documentElement.classList.add("is-embed");
    if (params.get("data") === "1") document.documentElement.classList.add("has-data");
  }
}
