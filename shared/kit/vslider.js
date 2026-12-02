// =========================================================
// vslider.js – מחוון אנכי: למעלה = יותר
// מתאים לגובה, לעומק או למפלס.
//   const alt = createVSlider(host, {
//     label: "גובה", min: -430, max: 11000, value: 0,
//     small: 100, big: 1000,                // חצים / PageUp ו-PageDown
//     dragStep: 100,                        // גרירה נצמדת למאות (לא חובה)
//     format: (v) => `${v} מ׳`,             // הטקסט הגלוי (HTML)
//     valueText: (v) => `${v} מטר`,         // מה שקורא מסך אומר
//     onInput: (v) => …
//   });
//   alt.value       הערך עכשיו
//   alt.set(v)      שינוי מתוך הקוד (לא מפעיל את onInput)
// בגרירה (עכבר ומגע) הערך נצמד לכפולות של dragStep, כדי שבטבלה יהיו מספרים עגולים.
// בלי dragStep כל מספר שלם אפשרי. הקצוות (min ו-max) תמיד אפשריים.
// המקלדת זזה בקפיצות, ואחרי קפיצה לקצה או מתחנה הערך נשאר מדויק.
// Home ו-End קופצים לקצוות.
// =========================================================

let count = 0;

export function createVSlider(host, { label, min, max, value = min, small = 1, big = 10, dragStep = 1, format = String, valueText = String, topLabel, bottomLabel, onInput }) {
  const id = `vslider-${++count}`;
  const box = document.createElement("div");
  box.className = "control vslider";
  box.innerHTML = `
    <label class="control-label" for="${id}"></label>
    <output class="vslider-value" for="${id}" aria-live="off"></output>
    <span class="vslider-end" aria-hidden="true"></span>
    <div class="vslider-track">
      <input type="range" id="${id}" min="${min}" max="${max}" step="1" aria-orientation="vertical">
    </div>
    <span class="vslider-end" aria-hidden="true"></span>`;
  const input = box.querySelector("input");
  const out = box.querySelector("output");
  const [top, bottom] = box.querySelectorAll(".vslider-end");
  box.querySelector("label").textContent = label;
  top.innerHTML = topLabel ?? format(max);
  bottom.innerHTML = bottomLabel ?? format(min);

  function show() {
    const v = Number(input.value);
    out.innerHTML = format(v);
    input.setAttribute("aria-valuetext", valueText(v));
  }
  function set(v) {
    if (Number(input.value) === v) return;
    input.value = String(v);
    show();
  }
  function change(v) {
    const next = Math.max(min, Math.min(max, v));
    if (next === Number(input.value)) return;
    input.value = String(next);
    show();
    onInput?.(next);
  }

  input.value = String(value);
  show();
  input.addEventListener("input", () => {
    const v = Number(input.value);
    if (dragStep > 1 && v !== min && v !== max) {
      const snapped = Math.max(min, Math.min(max, Math.round(v / dragStep) * dragStep));
      if (snapped !== v) input.value = String(snapped);
    }
    show();
    onInput?.(Number(input.value));
  });
  // קפיצות במקלדת, למספר העגול הבא: מ-430- חץ למעלה מגיע ל-400-,
  // ומ-8,849 הוא מגיע ל-8,900
  const next = (v, step, dir) => (dir > 0 ? Math.floor(v / step) * step + step : Math.ceil(v / step) * step - step);
  input.addEventListener("keydown", (e) => {
    const v = Number(input.value);
    const steps = { ArrowUp: [small, 1], ArrowRight: [small, 1], ArrowDown: [small, -1], ArrowLeft: [small, -1], PageUp: [big, 1], PageDown: [big, -1] };
    if (e.key in steps) {
      e.preventDefault();
      change(next(v, ...steps[e.key]));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      change(e.key === "Home" ? min : max);
    }
  });
  host.append(box);
  return { set, get value() { return Number(input.value); } };
}
