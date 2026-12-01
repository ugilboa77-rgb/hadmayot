// =========================================================
// storage.js – שמירה זמנית בדפדפן (sessionStorage)
// השמירה נשארת ברענון, ובדרך כלל נמחקת כשסוגרים את הלשונית.
// כך התלמיד הבא באותו מחשב לא אמור לראות את המדידות הקודמות.
// שום מידע לא נשלח מהמחשב. אם האחסון חסום, הכול עובד בלי שמירה.
// =========================================================

const PREFIX = "hadmayot:";

/** מחזיר את מה שנשמר, או null אם אין שמירה, היא פגומה או שהאחסון חסום */
export function load(key) {
  try {
    return JSON.parse(sessionStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

/** שומר ערך. הערך null מוחק את השמירה */
export function save(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(PREFIX + key);
    else sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // האחסון חסום או מלא. ההדמיה ממשיכה בלי שמירה
  }
}
