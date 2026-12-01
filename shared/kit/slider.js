// =========================================================
// slider.js – מחוון עם מספר גלוי ותוויות קצה צמודות לפס
// הערכים עולים משמאל לימין, כמו במד ובגרף. חץ ימינה מגביר.
// הכותרת והתוויות עצמן בעברית, מימין לשמאל.
//   const speed = createSlider(host, {
//     label: "מהירות סיבוב", min: 0, max: 10, value: 0,
//     startLabel: "עומד", endLabel: "מהר מאוד", onInput: (v) => …
//   });
//   speed.value            הערך עכשיו
//   speed.set(5)           שינוי מתוך הקוד (לא מפעיל את onInput)
// =========================================================

let count = 0;

export function createSlider(host, { label, min = 0, max = 10, step = 1, value = min, startLabel, endLabel, onInput }) {
  const id = `slider-${++count}`;
  const box = document.createElement("div");
  box.className = "control slider";
  box.innerHTML = `
    <div class="slider-head">
      <label class="control-label" for="${id}"></label>
      <output class="slider-value" for="${id}" aria-live="off"></output>
    </div>
    <input type="range" dir="ltr" id="${id}" min="${min}" max="${max}" step="${step}">
    <div class="slider-ends" dir="ltr" aria-hidden="true"><span dir="rtl"></span><span dir="rtl"></span></div>`;
  const input = box.querySelector("input");
  const out = box.querySelector("output");
  const [start, end] = box.querySelectorAll(".slider-ends span");
  box.querySelector("label").textContent = label;
  start.textContent = startLabel;
  end.textContent = endLabel;

  function show() {
    const v = Number(input.value);
    out.textContent = String(v);
    const word = v === min ? `, ${startLabel}` : v === max ? `, ${endLabel}` : "";
    input.setAttribute("aria-valuetext", `${v} מתוך ${max}${word}`);
  }
  function set(v) {
    if (Number(input.value) === v) return;
    input.value = String(v);
    show();
  }

  input.value = String(value);
  show();
  input.addEventListener("input", () => {
    show();
    onInput?.(Number(input.value));
  });
  host.append(box);
  return { set, get value() { return Number(input.value); } };
}
