// =========================================================
// copy.js – העתקה ללוח
//   setupCopy(button, textarea, status)   כפתור שמעתיק טקסט מתיבה
//   await copyRich(html, text)            העתקה עם עיצוב (למשל טבלה).
//                                         מחזיר true אם ההעתקה הצליחה
// =========================================================

/** אם הדפדפן חוסם העתקה, הטקסט מסומן ואפשר להעתיק עם Ctrl+C */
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

/** מעתיק גם HTML (ל-Docs ול-Word) וגם טקסט רגיל (לתוכנות בלי טבלאות) */
export async function copyRich(html, text) {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);
    return true;
  } catch {
    // למשל: דפדפן ישן, או אתר מטמיע שלא מרשה גישה ללוח
    return copyOldWay(html, text);
  }
}

// הדרך הישנה: מפעילים פקודת "העתקה" ומחליפים את מה שנכנס ללוח
function copyOldWay(html, text) {
  let filled = false;
  const onCopy = (e) => {
    e.preventDefault();
    e.clipboardData.setData("text/html", html);
    e.clipboardData.setData("text/plain", text);
    filled = true;
  };
  // חלק מהדפדפנים מעתיקים רק כשיש טקסט מסומן
  const helper = document.createElement("span");
  helper.textContent = "העתקה";
  helper.className = "visually-hidden";
  helper.setAttribute("aria-hidden", "true");
  document.body.append(helper);
  getSelection().selectAllChildren(helper);

  document.addEventListener("copy", onCopy);
  try {
    return document.execCommand("copy") && filled;
  } catch {
    return false;
  } finally {
    document.removeEventListener("copy", onCopy);
    getSelection().removeAllRanges();
    helper.remove();
  }
}
