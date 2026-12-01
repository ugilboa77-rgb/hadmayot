// =========================================================
// segmented.js – בורר: כמה כפתורים בשורה אחת, ואחד מהם נבחר
//   const magnet = createSegmented(host, {
//     label: "חוזק המגנט", value: "mid",
//     options: [["weak", "חלש"], ["mid", "בינוני"], ["strong", "חזק"]],
//     onChange: (v) => …
//   });
// כדאי לבחור מילים קצרות: כל הכפתורים באותו רוחב, בשורה אחת.
// =========================================================

let count = 0;

export function createSegmented(host, { label, options, value, onChange }) {
  const name = `seg-${++count}`;
  const box = document.createElement("fieldset");
  box.className = "control";
  const legend = document.createElement("legend");
  legend.className = "control-label";
  legend.textContent = label;
  const row = document.createElement("div");
  row.className = "seg";

  const inputs = options.map(([key, text]) => {
    const wrap = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = key;
    const span = document.createElement("span");
    span.textContent = text;
    wrap.append(input, span);
    row.append(wrap);
    input.addEventListener("change", () => onChange?.(key));
    return input;
  });

  function set(key) {
    inputs.forEach((input) => { input.checked = input.value === key; });
  }
  set(value);
  box.append(legend, row);
  host.append(box);
  return { set, get value() { return inputs.find((i) => i.checked)?.value; } };
}
