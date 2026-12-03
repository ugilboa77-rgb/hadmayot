// =========================================================
// yellowstone.js – החיבור בין המודל, הציור והפקדים
// שלב 3 (בעבודה): בינתיים מצייר את העמק ב-1900, ברמה 1.
// השעון, הרמות והפקדים יתווספו אחרי שאודי יאשר את הסקיצה.
// =========================================================
import * as m from "./model.js";
import { setupValley, drawValley, drawLegend } from "./valley.js";
import { setupReset } from "../../shared/kit/reset.js";
import { setupFullscreen } from "../../shared/kit/fullscreen.js";

const level = 1;
const p = m.paramsFor(m.DEFAULT_MODEL);
const run = m.simulate({ level, events: m.SCENARIOS.history.events });
const svg = setupValley(document.getElementById("valley"));

function show(year) {
  const s = m.at(run, year);
  drawValley(svg, { ...s, year, level, fear: p.phi * s.W / (s.W + p.W50) });
}
drawLegend(document.getElementById("legend"), level);
show(m.START_YEAR);

setupReset(document.getElementById("reset"), () => show(m.START_YEAR));
setupFullscreen(document.getElementById("full"), document.getElementById("sim"));
