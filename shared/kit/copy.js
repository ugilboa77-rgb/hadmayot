// =========================================================
// copy.js – כפתור שמעתיק טקסט מתוך תיבה (למשל קוד הטמעה)
//   setupCopy(button, textarea, status)
// אם הדפדפן חוסם העתקה, הטקסט מסומן ואפשר להעתיק עם Ctrl+C.
// =========================================================

export function setupCopy(button, textarea, status) {
  button.addEventListener("click", async () => {
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(textarea.value);
      status.textContent = "הקוד הועתק.";
    } catch {
      textarea.focus();
      textarea.select();
      status.textContent = "הקוד מסומן. כדי להעתיק, לחצו Ctrl+C.";
    }
  });
}
