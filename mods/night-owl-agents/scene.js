// The engineering office: one recessed panoramic city window, a live status
// panel and a workstation. Native rectangles and loops, never image layers.
import { div } from "gpui-kit";
import { theme } from "herdr";
import { workspaceArchitecture } from "./architecture.js";
import { CUENCA } from "./weather.js";
import { textSize } from "./typography.js";

const U = 4;
// Extra viewport space below the original wall/workstation coordinate system.
export const OFFICE_FLOOR_DEPTH = 8;
const snap = (v) => Math.round(v / U) * U;
const r = (x, y, w, h, c) => div().absolute().left(x).top(y).w(w).h(h).bg(c);
const rnd = (i) => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };

function ellipse(cx, cy, rx, ry, c) {
  const out = [];
  for (let dy = -ry; dy < ry; dy += 2) {
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - ((dy + 1) / ry) ** 2)));
    if (half > 0) out.push(r(cx - half, cy + dy, half * 2, 2, c));
  }
  return out;
}

// The tech corner on the wall: a server rack (drive bays, vents and fans, a glowing light on every unit) and a modern little desk with a monitor, keyboard and a mug.
const LIGHTS = ["#f4723a", "#f9d23c", "#8fcb4f", "#37c5d6", "#c678dd", "#ef5350"];
const CODE = ["#c792ea", "#82aaff", "#addb67", "#ffeb95", "#ecc48d", "#7fdbca"]; // keyword, function, string, class, tag, type
function ledWall(x, w, base, isMusicPlaying = false, load = 0) {
  const o = [], top = 8, rw = w >= 64 ? snap(Math.min(28, w * 0.34)) : snap(w), rh = snap(Math.min(base - top, 80)), rt = base - rh;
  // Server rack: a cabinet with a lit top cap, a darker side, a plinth with feet, and units of three kinds.
  o.push(r(x - 2, rt - 2, rw + 4, rh + 2, "#0a0c1a"), r(x, rt, rw, rh, "#1a1f3d"), r(x + rw - 3, rt, 3, rh, "#12152c"), r(x, rt, 1, rh, "#2c3366"),
    r(x, rt, rw, 3, "#2c3366"), r(x + 3, rt + 4, rw - 8, 5, "#0a0d26"), r(x + 3, rt + 4, rw - 8, 1, "#3a4180"), r(x, base - 5, rw, 5, "#10132a"), r(x + 1, base - 1, 4, 1, "#3a3f66"), r(x + rw - 5, base - 1, 4, 1, "#3a3f66"));
  for (let c = 0; c < Math.floor((rw - 12) / 2); c++) { const h = 1 + Math.floor(rnd(c * 3 + 1) * 3); o.push(r(x + 5 + c * 2, rt + 8 - h, 1, h, c % 4 === 3 ? "#ffeb95" : "#addb67")); }
  o.push(r(x - 6, rt - 4, rw + 12, rh + 4, "#a78bfa0b"));
  const units = Math.max(3, Math.floor((rh - 22) / 11));
  for (let k = 0; k < units; k++) {
    const uy = rt + 11 + k * 11, ux = x + 3, uw = rw - 8, kind = k % 4, ledC = LIGHTS[[2, 2, 0, 3, 2, 1][k % 6]];
    o.push(r(ux, uy, uw, 9, "#252b52"), r(ux, uy, uw, 1, "#3a4180"), r(ux, uy + 8, uw, 1, "#0f1226"));
    if (kind === 0) for (let b = 0; b < Math.min(3, Math.floor((uw - 10) / 5)); b++) o.push(r(ux + 8 + b * 5, uy + 2, 4, 5, "#323a70"), r(ux + 8 + b * 5, uy + 2, 4, 1, "#4a529a"));
    else if (kind === 1) for (let v = 0; v < Math.floor((uw - 10) / 3); v++) o.push(r(ux + 8 + v * 3, uy + 2, 1, 5, "#10132a"));
    else if (kind === 3) for (let q = 0; q < Math.floor((uw - 10) / 3); q++) {
      const pc = rnd(k * 9 + q) > 0.5 ? "#8fcb4f" : "#f4a23a", port = r(ux + 8 + q * 3, uy + 3, 2, 3, pc);
      o.push(r(ux + 8 + q * 3, uy + 6, 2, 1, "#10132a"), (q + k) % 3 === 0 ? port.loop("opacity", { from: 0.2, to: 1, period: 350 + ((q * 170 + k * 90) % 500), easing: "linear" }) : port);
    }
    else for (let f = 0; f < (uw >= 28 ? 2 : 1); f++) o.push(r(ux + 8 + f * 8, uy + 2, 5, 5, "#10132a"), r(ux + 9 + f * 8, uy + 3, 3, 3, "#323a70"));
    o.push(r(ux + 1, uy + 2, 5, 5, ledC + "33"));
    // One busy unit per sub-agent or shell job in the office: a green light blinking fast.
    const busy = k < load, led = r(ux + 2, uy + 3, 3, 3, busy ? "#addb67" : ledC);
    o.push(busy ? led.loop("opacity", { from: 0.15, to: 1, period: 220 + ((k * 97) % 240), easing: "linear" })
      : k % 3 === 1 ? led.loop("opacity", { from: 0.25, to: 1, period: 700 + k * 230, easing: "ease-in-out" }) : led);
  }
  if (w >= 64) {
    const rx = x + 3, ry = rt - 11;
    o.push(
      r(rx, ry + 2, 18, 9, "#122d42"),
      r(rx + 4, ry, 10, 2, "#1d3b53"),
      r(rx + 2, ry + 4, 4, 5, "#0b2942"),
      r(rx + 3, ry + 5, 2, 3, isMusicPlaying ? "#82aaff" : "#1d3b53"),
      r(rx + 12, ry + 4, 4, 5, "#0b2942"),
      r(rx + 13, ry + 5, 2, 3, isMusicPlaying ? "#82aaff" : "#1d3b53"),
      r(rx + 7, ry + 4, 4, 4, "#01111d"),
      r(rx + 15, ry - 3, 1, 3, "#82aaff"),
      r(rx + 8, ry + 2, 2, 1, isMusicPlaying ? "#addb67" : "#5f7e97")
    );
    if (isMusicPlaying) {
      o.push(
        r(rx + 4, ry - 6, 2, 2, "#c792ea").loop("opacity", { from: 0.1, to: 1, period: 1400, easing: "ease-in-out" }),
        r(rx + 5, ry - 9, 1, 4, "#c792ea").loop("opacity", { from: 0.1, to: 1, period: 1400, easing: "ease-in-out" }),
        r(rx + 11, ry - 9, 2, 2, "#82aaff").loop("opacity", { from: 0.8, to: 0.1, period: 1700, easing: "ease-in-out" }),
        r(rx + 12, ry - 12, 1, 4, "#82aaff").loop("opacity", { from: 0.8, to: 0.1, period: 1700, easing: "ease-in-out" }),
        r(rx + 17, ry - 5, 2, 2, "#ecc48d").loop("opacity", { from: 0.2, to: 0.9, period: 1200, easing: "ease-in-out" })
      );
    }
  }
  if (w < 64) return o;
  // A little desk on the baseboard: a slim modern desk, and on it a monitor (code editor with a gutter, minimap and status bar), a keyboard, a mouse and a mug.
  const flick = (el, from, period) => el.loop("opacity", { from, to: 1, period, easing: "linear" });
  const mx = x + rw + 6, mw = snap(w - rw - 6), deskY = base - 17;
  const mh = Math.max(24, Math.min(deskY - top - 20, Math.round(mw * 0.8)));
  const my = deskY - 11 - mh, sy = my + mh + 3;
  o.push(r(mx - 4, my - 6, mw + 8, mh + 12, "#82aaff0c"), // the screen's glow on the wall
    r(mx - 6, base, mw + 12, 2, "#0a0c1a66"),
    // Editable furniture only; monitor geometry and all monitor drawing below
    // are protected. The four-pixel top uses the existing deskY and footprint.
    r(mx - 5, deskY + 4, mw + 10, base - deskY - 4, "#e6954510"),
    r(mx - 5, deskY, mw + 10, 4, "#ba7d50").id("office-desk-top"), r(mx - 5, deskY, mw + 10, 1, "#f4ce93"),
    r(mx - 5, deskY + 1, mw + 10, 1, "#d6a16a"), r(mx - 5, deskY + 3, mw + 10, 1, "#754960"),
    r(mx - 3, deskY + 4, 4, base - deskY - 4, "#282640"), r(mx - 3, deskY + 4, 1, base - deskY - 4, "#9e7b8b"),
    r(mx - 4, base - 1, 7, 1, "#1d2038"), r(mx + 2, deskY + 5, mw - 3, 2, "#161c34"),
    r(mx + mw - 17, deskY + 4, 19, base - deskY - 4, "#25263e"),
    r(mx + mw - 16, deskY + 5, 17, 5, "#7887a6").id("office-desk-drawer-0"), r(mx + mw - 16, deskY + 5, 17, 1, "#bdc0cd"),
    r(mx + mw - 16, deskY + 11, 17, 5, "#657592").id("office-desk-drawer-1"), r(mx + mw - 16, deskY + 11, 17, 1, "#a5afc4"),
    r(mx + mw - 10, deskY + 7, 6, 1, "#272e45"), r(mx + mw - 10, deskY + 13, 6, 1, "#272e45"),
    r(mx + mw - 10, deskY + 8, 6, 1, "#b6b1a2"), r(mx + mw - 10, deskY + 14, 6, 1, "#929dad"),
    r(mx + mw, deskY + 6, 1, 9, "#3e4b69"),
    r(mx, deskY + 4, Math.max(1, mw - 20), 1, "#ffc06c88"), r(mx - 5, base - 2, mw + 10, 2, "#f5a45812"),
    // the monitor: bezel with a light top edge, a neck and a foot
    r(mx - 3, my - 6, mw + 6, 2, "#ecc48d").loop("opacity", { from: 0.2, to: 1, period: 2600, easing: "ease-in-out" }), r(mx - 3, my - 6, mw + 6, 2, "#7fdbca").loop("opacity", { from: 1, to: 0.2, period: 2600, easing: "ease-in-out" }),
    r(mx - 3, my - 3, mw + 6, mh + 6, "#0a0c1a"), r(mx + Math.floor(mw / 2) - 1, my - 2, 2, 1, "#4a5090"), r(mx - 3, my - 3, mw + 6, 1, "#3a3f66"), r(mx, my, mw, mh, "#10143a"), r(mx, my + Math.floor(mh / 2), mw, Math.ceil(mh / 2), "#0e1233"),
    r(mx + Math.floor(mw / 2) - 2, sy, 4, deskY - sy, "#0a0c1a"), r(mx + Math.floor(mw / 2) - 9, deskY - 3, 18, 3, "#0a0c1a"), r(mx + Math.floor(mw / 2) - 9, deskY - 3, 18, 1, "#3a3f66"),
    // title bar with three dots and a tab
    r(mx, my, mw, 5, "#232a5c"), r(mx + 2, my + 1, 3, 3, "#ef5350"), r(mx + 7, my + 1, 3, 3, "#ffeb95"), r(mx + 12, my + 1, 3, 3, "#addb67"), r(mx + 18, my + 1, Math.min(14, mw - 40), 4, "#10143a"), flick(r(mx + mw - 12, my + 1, 9, 3, "#addb67"), 0.35, 1000),
    // status bar
    r(mx, my + mh - 4, mw, 4, "#1d2250"), r(mx + 2, my + mh - 3, 8, 2, "#82aaff"), flick(r(mx + 12, my + mh - 3, 6, 2, "#addb67"), 0.3, 800), r(mx + mw - 9, my + mh - 3, 6, 2, "#ffeb95"),
    // keyboard, mouse, mug with steam
    r(mx + 2, deskY - 4, Math.min(mw - 14, 28), 4, "#101a30"),
    r(mx + 3, deskY - 3, Math.min(mw - 16, 26), 3, "#38415b"),
    r(mx + 3, deskY - 1, Math.min(mw - 16, 26), 1, "#b2a6bd"),
    r(mx + mw - 13, deskY - 3, 6, 3, "#15273e"),
    r(mx + mw - 12, deskY - 2, 4, 2, "#65728a"), r(mx + mw - 11, deskY - 2, 1, 1, "#c6c8cc"),
    r(mx + mw - 6, deskY - 5, 5, 5, "#eee5db"), r(mx + mw - 1, deskY - 4, 2, 3, "#eee5db"),
    r(mx + mw - 5, deskY - 5, 3, 1, "#6b4430"), r(mx + mw - 6, deskY - 4, 1, 4, "#b5a4a0"),
    r(mx + mw - 4, deskY - 3, 1, 2, "#ee914e"),
    r(mx + mw - 5, deskY - 2, 3, 1, "#ee914e"),
    r(mx + mw - 5, deskY - 9, 1, 3, "#d6deeb").loop("opacity", { from: 0, to: 0.7, period: 1600, easing: "ease-in-out" }), r(mx + mw - 3, deskY - 11, 1, 3, "#d6deeb").loop("opacity", { from: 0.6, to: 0, period: 1900, easing: "ease-in-out" }));
  for (let key = 0; key < Math.min(8, Math.floor((mw - 16) / 3)); key++) {
    o.push(r(mx + 4 + key * 3, deskY - 3, 2, 1, key % 3 ? "#e9d8b8" : "#a9bdd4"));
  }
  // The monitor shows a worker processing data: code on top with the lines being run shimmering, and under it a live log (finished batches in green,
  // the current one blinking amber, the text flickering as it streams), a progress bar with a blinking frontier and a throughput meter.
  const edH = Math.floor((mh - 15) * 0.42), tY = my + 8 + edH + 2, tH = my + mh - 5 - tY;
  if (tH >= 12) {
    o.push(r(mx, tY, mw, tH, "#080b22"), r(mx, tY, mw, 1, "#2a3270"));
    const logRows = Math.min(5, Math.floor((tH - 9) / 4));
    for (let l = 0; l < logRows; l++) {
      const y = tY + 3 + l * 4, cur = l === logRows - 1, wMax = Math.max(6, mw - 28), mwid = 5 + Math.floor(rnd(l * 5 + 2) * (wMax - 5));
      o.push(cur ? flick(r(mx + 2, y, 2, 2, "#ffeb95"), 0.1, 520) : r(mx + 2, y, 2, 2, "#addb67"), r(mx + 6, y, 5, 2, "#4a529a"),
        flick(r(mx + 13, y, mwid, 2, cur ? "#e6e9f5" : "#7a84bd"), cur ? 0.25 : 0.55, cur ? 330 : 1100 + l * 370),
        r(mx + mw - 8, y, 5, 2, cur ? "#ffeb95" : "#7fdbca"));
    }
    const py = tY + tH - 5, segs = Math.floor((mw - 6 - 14) / 3), lit = Math.max(1, segs - 2);
    for (let q = 0; q < segs; q++) { const seg = r(mx + 3 + q * 3, py, 2, 2, q < lit ? "#addb67" : "#1d2250"); o.push(q === lit - 1 ? flick(seg, 0.2, 600) : seg); }
    for (let t = 0; t < 4; t++) { const h = 2 + Math.floor(rnd(t * 3 + 5) * 3); o.push(flick(r(mx + mw - 14 + t * 3, py + 2 - h, 2, h, "#82aaff"), 0.25, 380 + t * 170)); }
  }
  const rows = Math.floor(edH / 4), indents = [0, 1, 1, 2, 2, 1, 2, 0, 1, 2, 1, 0], right = mx + mw - 9;
  for (let row = 0; row < rows; row++) {
    const ry = my + 8 + row * 4;
    o.push(r(mx + 2, ry, 2, 2, "#3a3f66"));
    if (row === 2) o.push(r(mx + 5, ry - 1, mw - 10, 4, "#ffffff0b"));
    if (row % 5 === 4) continue;
    let cx = mx + 7 + indents[row % indents.length] * 4;
    for (let part = 0; part < 3; part++) {
      const pw = 4 + Math.floor(rnd(row * 7 + part * 3) * 11);
      if (cx + pw > right) break;
      o.push(r(cx, ry, pw, 2, CODE[Math.floor(rnd(row * 11 + part * 5 + 2) * CODE.length)]));
      cx += pw + 2;
    }
  }
  for (const [rr, per] of [[1, 1100], [3, 1500]]) if (rr < rows) o.push(flick(r(mx + 5, my + 7 + rr * 4, mw - 10, 4, "#addb6722"), 0.15, per));
  for (let m = 0; m < Math.floor(edH / 3); m++) o.push(r(mx + mw - 6, my + 8 + m * 3, 2 + Math.floor(rnd(m * 4 + 1) * 3), 1, "#4a529a"));
  o.push(r(mx + 7 + 4, my + 8 + Math.min(rows - 1, 3) * 4, 2, 2, "#d6deeb").loop("opacity", { from: 0, to: 1, period: 900, easing: "ease-in-out" }));
  return o;
}

export const yHorizon = (H) => snap(snap(H) * 0.3); // where the wall ends and the floor begins

// The time of day from the local clock: the sky, the city, the sun or the moon and the light on the floor follow it.
export function phaseOf(date) {
  const h = date.getHours() + date.getMinutes() / 60;
  const name = h >= 5 && h < 7.5 ? "dawn" : h >= 7.5 && h < 17.5 ? "day" : h >= 17.5 && h < 20.5 ? "dusk" : "night";
  // How far the sun (5:00 to 20:30) or the moon (20:30 to 5:00) has crossed the sky, 0 to 1.
  const progress = name === "night" ? (((h - 20.5) + 24) % 24) / 8.5 : (h - 5) / 15.5;
  return { name, h, progress: Math.max(0, Math.min(1, progress)) };
}

// Hand-placed foreground architecture from the approved panorama. Each entry
// keeps its workspace index: x/width/height fractions, roof, facade, light
// columns and floors. Window grids are authored per tower, not pixel-density loops.
const OFFICE_TOWERS = [
  [0.015, 0.075, 0.47, "crown", 0, 3, 6],
  [0.100, 0.055, 0.28, "flat", 1, 2, 3],
  [0.160, 0.085, 0.38, "terrace", 2, 2, 5],
  [0.270, 0.070, 0.70, "spire", 0, 3, 7],
  [0.345, 0.075, 0.10, "flat", 2, 2, 1],
  [0.430, 0.065, 0.30, "setback", 1, 2, 3],
  [0.500, 0.075, 0.60, "crown", 0, 3, 6],
  [0.575, 0.090, 0.39, "terrace", 2, 2, 4],
  [0.680, 0.080, 0.73, "antenna", 0, 3, 9],
  [0.790, 0.065, 0.37, "setback", 1, 2, 4],
  [0.840, 0.075, 0.24, "flat", 2, 3, 3],
  [0.920, 0.070, 0.53, "crown", 0, 3, 6],
];

// Occupancy is composed in rows, not scattered independently across the facade.
const OFFICE_FACADE_LIGHTS = [
  ["111", "101", "110", "011", "101", "111"],
  ["11", "01", "10"],
  ["11", "10", "01", "11", "10"],
  ["111", "101", "011", "110", "101", "001", "111"],
  ["11"],
  ["10", "11", "01"],
  ["111", "110", "011", "101", "010", "111"],
  ["11", "01", "10", "11"],
  ["111", "001", "110", "011", "101", "110", "101", "000", "111"],
  ["11", "10", "01", "11"],
  ["111", "010", "101"],
  ["111", "101", "011", "110", "001", "111"],
];

// Rear silhouettes are independently composed, not repeats of the foreground.
// Fractions remain fixed across phases and resizing; the last value is a spire.
const OFFICE_CITY_DEPTH = [
  [
    [0.00, 0.035, 0.20, 1], [0.04, 0.04, 0.24, 0], [0.09, 0.03, 0.18, 0],
    [0.14, 0.05, 0.29, 1], [0.21, 0.04, 0.23, 0], [0.25, 0.04, 0.32, 0],
    [0.31, 0.03, 0.26, 1], [0.37, 0.05, 0.31, 0], [0.44, 0.035, 0.28, 0],
    [0.49, 0.04, 0.34, 1], [0.55, 0.04, 0.24, 0], [0.60, 0.04, 0.29, 0],
    [0.65, 0.045, 0.35, 1], [0.72, 0.04, 0.27, 0], [0.76, 0.03, 0.20, 0],
    [0.81, 0.04, 0.31, 1], [0.87, 0.04, 0.27, 0], [0.94, 0.06, 0.25, 0],
  ],
  [
    [0.00, 0.03, 0.30, 1], [0.08, 0.04, 0.24, 0], [0.13, 0.035, 0.44, 1],
    [0.20, 0.04, 0.32, 0], [0.24, 0.03, 0.37, 1], [0.33, 0.04, 0.28, 0],
    [0.38, 0.04, 0.37, 1], [0.45, 0.035, 0.45, 1], [0.55, 0.045, 0.39, 0],
    [0.62, 0.04, 0.48, 1], [0.73, 0.04, 0.32, 0], [0.77, 0.03, 0.20, 0],
    [0.82, 0.03, 0.31, 1], [0.87, 0.04, 0.37, 1], [0.96, 0.04, 0.29, 0],
  ],
];

const OFFICE_STARS = [
  [0.04, 0.10], [0.10, 0.06], [0.15, 0.15], [0.22, 0.07], [0.29, 0.13],
  [0.34, 0.06], [0.39, 0.19], [0.45, 0.10], [0.52, 0.05], [0.56, 0.17],
  [0.60, 0.12], [0.65, 0.06], [0.71, 0.18], [0.80, 0.08], [0.88, 0.06],
  [0.93, 0.13], [0.08, 0.36], [0.36, 0.38], [0.42, 0.31], [0.49, 0.40],
  [0.57, 0.34], [0.72, 0.40], [0.84, 0.38], [0.91, 0.31],
];

// Shared by drawing and clickable hotspots. Protected workstation coordinates
// deliberately retain their original formulas.
export function sceneLayout(W, H) {
  W = snap(W); H = snap(H);
  const yH = yHorizon(H), base = yH - 8;
  const rackW = Math.max(64, Math.min(110, snap(W * 0.27))), rackX = W - rackW - 10;
  const rackCab = rackW >= 64 ? snap(Math.min(28, rackW * 0.34)) : snap(rackW), rackTop = base - snap(Math.min(base - 8, 80));
  const cw = rackX - 30, x0 = 24;
  const winY = snap(yH * 0.10), winH = snap(yH * 0.62);
  const windowRight = W >= 400 ? Math.min(cw + 20, W - 184) : cw + 20;
  const wins = [{ x: x0, y: winY, w: Math.max(32, windowRight - x0), h: winH, seed: 1, moon: true }];
  const buildings = wins.flatMap((wn) => {
    return OFFICE_TOWERS.map(([left, width, height, roof, facade, windowColumns, windowFloors], i) => {
      const bh = Math.max(8, Math.round(wn.h * height));
      const roofH = roof === "spire" ? Math.max(6, Math.round(bh * 0.28)) : roof === "antenna" ? 7 : 4;
      return { x: wn.x + Math.round(wn.w * left), y: wn.y + wn.h - bh,
        w: Math.max(3, Math.round(wn.w * width)), h: bh, i, seed: wn.seed, roof, roofH, facade, windowColumns, windowFloors };
    });
  });
  const sill = winY + winH + 4, bx = x0 + 12, bw = cw - 8 - bx, bh = 22;
  const board = base - sill >= bh + 12 && bw >= 96
    ? { x: bx, y: snap(sill + Math.max(6, (base - sill - bh) / 2)), w: bw, h: bh } : null;
  return { W, H, yH, base, rackX, rackW, rackCab, rackTop, cw, wins, buildings, board,
    cooler: { x: cw, y: base - 54, w: 20, h: 54 }, plant: { x: 0, y: base - 84, w: 36, h: 84 } };
}


// The approved navy office: architecture is shared; only outdoor light changes.
// All sky/city elements are children of a clipped window opening, never the wall.
const OFFICE_ART = {
  dawn: {
    sky: ["#4757b2", "#4e59b6", "#555cba", "#5c5ebe", "#6360c2", "#6c61c4", "#7462c6", "#7d64c7",
      "#8665c9", "#9068c9", "#9a6ac9", "#a36dc9", "#ad70c9", "#b874c6", "#c278c2", "#cc7dbf",
      "#d781bc", "#de88b6", "#e68fb0", "#ee96ab", "#f59da5", "#f8a89f", "#fab298", "#fcbc92", "#ffc78c"],
    far: "#79577f", middle: "#4c4574", face: "#253451", side: "#19233f", edge: "#5a5b8d",
    window: "#ffe49a", hotWindow: "#edb06b", unlit: "#52618a", roof: "#d2b4ae",
    cloud: ["#292460", "#33276a", "#49377f", "#654891", "#845ea9", "#a773ba", "#d58fc1", "#f2b286"],
    cloudRim: "#ffe09a",
  },
  day: {
    sky: ["#0758b7", "#0760be", "#0867c6", "#086ece", "#0876d5", "#0b7dda", "#0e84df", "#128ce4",
      "#1593e9", "#1b98eb", "#219eec", "#27a4ee", "#2da9f0", "#35aef1", "#3cb2f2", "#44b6f3",
      "#4cbbf4", "#56c0f4", "#5fc4f5", "#68c9f6", "#72cef6", "#7dd2f6", "#88d6f7", "#92dbf8", "#9ddff8"],
    far: "#6e9ecb", middle: "#4879ad", face: "#173b66", side: "#0b2648", edge: "#3b6d9b",
    window: "#9bd4ef", hotWindow: "#d7eff9", unlit: "#4b85b3", roof: "#a1cce6",
    cloud: ["#1c326b", "#203c80", "#274992", "#2e5aa9", "#3b73bf", "#4b8bd2", "#65a8e6", "#84c9f5"],
    windowCloud: ["#285d9e", "#326eaf", "#3e82c2", "#4995d5", "#58a6e4", "#6db9ee", "#a2d9f5", "#e0f5ff"],
  },
  dusk: {
    sky: ["#1d276d", "#232974", "#292a7b", "#2f2c82", "#352e89", "#3e318e", "#463493", "#4e3898",
      "#573b9d", "#623e9f", "#6d40a2", "#7843a4", "#8346a6", "#8e4aa3", "#984ea0", "#a2539e",
      "#ad579b", "#b8609a", "#c36898", "#ce7096", "#d97995", "#e08291", "#e68a8c", "#ed9288", "#f49b84"],
    far: "#70496c", middle: "#45365d", face: "#182b4d", side: "#111c36", edge: "#4b4d80",
    window: "#ffd45c", hotWindow: "#f39b35", unlit: "#3f5278", roof: "#b8a5b8",
    cloud: ["#242052", "#2b225e", "#422c79", "#62388c", "#81489f", "#a05db1", "#c780bb", "#ed9ba5"],
    cloudRim: "#ffbf93",
  },
  night: {
    sky: ["#01152d", "#011630", "#021834", "#021a37", "#021b3a", "#021d3f", "#031f44", "#042148",
      "#04234d", "#042653", "#052a5a", "#062d60", "#063066", "#07346e", "#083976", "#093e7d",
      "#0a4285", "#0c478b", "#0e4c92", "#115298", "#13579e", "#155aa3", "#175ea8", "#1962ae", "#1b65b3"],
    far: "#255b92", middle: "#164071", face: "#0b2347", side: "#04162f", edge: "#315b8e",
    window: "#ffdf59", hotWindow: "#f4a033", unlit: "#244970", roof: "#95b5d6",
    cloud: ["#182b5b", "#20376f", "#29427f", "#334e8d", "#3f5e9b", "#4d71aa", "#5b83b9", "#7098cb"],
    windowCloud: ["#142345", "#192b4d", "#1c3158", "#203a64", "#254270", "#284877", "#2c4e80", "#42689b"],
  },
};

// One silhouette at four effective shades; "." preserves transparent edges.
const CLOUD_SHAPES = {
  wall: [
    "................................................................",
    ".....................................5666544....................",
    "...................................37776666542..................",
    "..................................6777765555432.................",
    ".................................677765555554332................",
    "................................37776555555444332...............",
    "................................77775555544443333...............",
    "...............................3777655544443332220...32.........",
    "...............................3777665444433322220.465440.......",
    "...............................377666544433222222245444330......",
    "...............................3776654443332222223554322232.....",
    "......................1577660..47777765543344443355422222330....",
    "......................777666547777776654444444456532212232210...",
    "....................07776665677666665544444556654332211111111...",
    "...................0777666557766555555444466644332222111111110..",
    "...................3776665577665544444444565333322111111111111..",
    "............37774403766665676654444444446643332111111111111111..",
    "...........576666777666656666654444443464332211111111111111111..",
    "..........6766666677766666555554444332333222111111111222122120..",
    ".......465766765545677665544444344322221111111111111222222121...",
    "...344577666665444445555444332233322222111111111111111222220....",
    ".067777665555544433333333332222222222222111111113210000000......",
    "....0000011222222222220000000022222221111110000011..............",
    "..............................000000000.........................",
  ],

};

// Compile the trace once. Coalesce vertically adjacent, identical runs as well
// as horizontal pixels, keeping the native rectangle count and render work low.
const CLOUD_ART = Object.fromEntries(Object.entries(CLOUD_SHAPES).map(([name, rows]) => {
  rows = rows.map(row => row.replace(/[0-7]/g, shade => String(Number(shade) | 1)));
  const rects = [], rimRects = [];
  let previous = new Map();
  for (const [row, pixels] of rows.entries()) {
    const current = new Map();
    for (let start = 0; start < pixels.length;) {
      let end = start + 1;
      while (end < pixels.length && pixels[end] === pixels[start]) end++;
      if (pixels[start] !== ".") {
        const key = `${start}:${end}:${pixels[start]}`;
        let rect = previous.get(key);
        if (rect) {
          rect[3]++;
        } else {
          rect = [start, row, end - start, 1, Number(pixels[start])];
          rects.push(rect);
        }
        current.set(key, rect);
      }
      start = end;
    }
    // Warm light belongs to the thin upper/left contour, not the whole face.
    for (let column = 0; column < pixels.length; column++) {
      if (pixels[column] === "." || Number(pixels[column]) < 4) continue;
      const leftEdge = column === 0 || pixels[column - 1] === ".";
      const topEdge = column < pixels.length * 0.67 && (row === 0 || rows[row - 1][column] === ".");
      if (leftEdge || topEdge) rimRects.push([column, row, 1, 1, 8]);
    }
    previous = current;
  }
  return [name, { rects, rimRects, width: Math.max(...rows.map(row => row.length)), height: rows.length }];
}));

function cloudPixels(out, scale, colors, rim) {
  // Fit the reference proportions without fractional-pixel edges or the old
  // integer-scale size jumps. Each traced boundary snaps to the native grid.
  const palette = rim ? [...colors, rim] : colors;
  const rects = rim ? [...CLOUD_ART.wall.rects, ...CLOUD_ART.wall.rimRects] : CLOUD_ART.wall.rects;
  for (const [left, top, width, height, color] of rects) {
    const l = Math.round(left * scale), t = Math.round(top * scale);
    const w = Math.round((left + width) * scale) - l, h = Math.round((top + height) * scale) - t;
    if (w <= 0 || h <= 0) continue;
    out.push(r(l, t, w, h, palette[color]));
  }
}

function pixelOfficeWall(out, W, yH, A, wins) {
  // The same wall continues behind the office, independently of outdoor time.
  out.push(workspaceArchitecture(W, yH, wins[0]));
  out.push(
    r(0, 0, W, 3, "#18294e"), r(8, 3, W - 16, 1, "#243761"),
    r(7, 5, W - 14, 1, "#162d4d"), r(7, 6, W - 14, 2, "#04172d"),
    r(0, yH - 7, W, 7, "#0b1630"), r(0, yH - 7, W, 1, "#344571"),
    r(0, yH - 5, W, 1, "#1d2d56"));
}

function ceilingLights(out, W, wins) {
  const opening = wins[0];
  if (!opening || W < 300) {
    return;
  }
  const centers = [opening.x + Math.round(opening.w * 0.22),
    opening.x + Math.round(opening.w * 0.78), W - 130, W - 38];
  for (const [index, center] of centers.entries()) {
    const pixels = [];
    // Stepped translucent cones, not an animation or a bright wall overlay.
    for (let step = 0; step < 5; step++) {
      pixels.push(r(-12 - step * 3, 8 + step * 3, 24 + step * 6, 3,
        ["#ffc96520", "#ffc96518", "#ffc96510", "#ffc96509", "#ffc96504"][step]));
    }
    pixels.push(r(-1, 0, 2, 4, "#3c5369"), r(-14, 4, 28, 3, "#10263e"),
      r(-11, 7, 22, 2, "#bba879"), r(-9, 9, 18, 2, "#ffe7a3"),
      r(-6, 11, 12, 1, "#fff0bd"));
    out.push(div().id(`office-ceiling-light-${index}`).absolute().left(center).top(3)
      .w(1).h(27).children(pixels));
  }
}

function timeAndWeather(out, W, yH, wins, now, opts) {
  const opening = wins[0];
  if (!opening) {
    return;
  }
  const x = opening.x + opening.w + 15, width = Math.floor(W - x - 8);
  const short = yH < 220;
  const height = short ? 62 : 92, top = short ? 22 : 30;
  if (width < 76 || yH < 188) {
    return;
  }
  const wide = width >= 140 && !short, split = width / 2;
  const weather = opts.weather;
  const stale = Boolean(weather && (opts.weatherError || now.getTime() - weather.updatedAt > 30 * 60000));
  const location = opts.location ?? CUENCA;
  const text = (id, label, left, y, w, size, color = "#e6f1fa") =>
    div().id(id).absolute().left(left).top(y).w(w).h(size + 5).truncate()
      .font_family("JetBrains Mono").text_size(textSize(size)).text_color(color).text_center().child(label);
  const hour = now.getHours(), minute = String(now.getMinutes()).padStart(2, "0");
  const date = `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][now.getDay()]}, ` +
    `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][now.getMonth()]} ${now.getDate()}`;
  const panel = div().id("office-time-weather").absolute().left(x).top(top).w(width).h(height)
    .tooltip(`${location.name}${weather ? ` · ${weather.label}` : ""} · Weather data: Open-Meteo (CC BY 4.0)\n` +
      (weather ? `Updated ${new Date(weather.updatedAt).toLocaleTimeString()}${stale ? " · Stale — retrying" : ""}`
        : opts.weatherError ? "Weather unavailable — retrying" : "Loading weather…"));
  if (wide) {
    // Native GPUI has no CSS grid-track API. These shared rows own both
    // equal-width cells, so the icon cannot move either numeric baseline.
    // JetBrains Mono provides equal-width (tabular) digits without a font feature.
    const label = (id, value, size, rowHeight, color = "#e6f1fa") =>
      div().id(id).w_full().h(rowHeight).flex_none().truncate().text_center()
        .font_family("JetBrains Mono").font_weight(500).text_size(textSize(size))
        .line_height(`${rowHeight}px`).text_color(color).child(value);
    const cell = child => div().w(split).h_full().flex_none().px(2).overflow_hidden()
      .children(child ? [child] : []);
    const row = (id, rowHeight, left, right) =>
      div().id(id).w_full().h(rowHeight).flex_none().flex().children([cell(left), cell(right)]);
    const clock = div().id("office-clock-row").w_full().h(26).flex_none()
      .flex().items_baseline().justify_center().gap(4)
      .children([
        div().id("office-clock").flex_none().font_family("JetBrains Mono").font_weight(500)
          .text_size(textSize(22)).line_height("26px").text_color("#e6f1fa")
          .child(`${hour % 12 || 12}:${minute}`),
        // Match the smaller font's optical baseline to the numeric line box.
        div().id("office-clock-period").relative().top(-3).flex_none().font_family("JetBrains Mono")
          .font_weight(500).text_size(textSize(10)).line_height("14px").text_color("#e6f1fa")
          .child(hour >= 12 ? "PM" : "AM"),
      ]);
    panel.flex().flex_col().gap(4).children([
      div().id("office-weather-icon-row").w_full().h(26).flex_none()
        .child(label("office-weather-icon", weather?.icon ?? "—", 23, 26)),
      row("office-weather-values-row", 26, clock,
        label("office-temperature", weather ? `${weather.temperature}${weather.unit}` : "—°C", 22, 26)),
      row("office-weather-details-row", 14,
        label("office-clock-date", date, 10, 14, "#a9c6d4"),
        label("office-condition", weather ? `${stale ? "~ " : ""}${weather.label}` : opts.weatherError ? "Offline" : "Loading…",
          10, 14, "#a9c6d4")),
      label("office-weather-location", `⌖ ${location.name}`, 10, 14, "#a9c6d4"),
    ]);
  } else {
    panel.children([
      text("office-clock", `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`, 0, 0, width, 15),
      text("office-clock-date", date, 0, short ? 18 : 23, width, 9, "#a9c6d4"),
      text("office-temperature", weather ? `${stale ? "~ " : ""}${weather.icon} ${weather.temperature}${weather.unit}` : opts.weatherError ? "Offline" : "Weather…",
        0, short ? 31 : 40, width, 14),
    ]);
    if (!short) {
      panel.child(text("office-condition", weather ? `${stale ? "~ " : ""}${weather.label}` : opts.weatherError ? "Offline" : "Loading…",
        0, 62, width, 9, "#a9c6d4"));
    }
    panel.child(text("office-weather-location", `⌖ ${location.name}`, 0, short ? 50 : 77, width, short ? 8 : 10, "#a9c6d4"));
  }
  out.push(panel);
}

function pixelOfficeFloor(out, W, wallHeight, layout) {
  // Extend the back of the floor behind the feet, not the furniture upward.
  // A visible blue plane separates the navy wall from its grounded contents.
  const y = layout.base - 4;
  const bottom = Math.round(wallHeight) + OFFICE_FLOOR_DEPTH;
  const depth = bottom - y;
  const front = bottom - 4;
  const pixels = [
    r(0, y, W, depth, "#0b233b"),
    r(0, y, W, 1, "#06162c"),
    r(0, y + 1, W, 1, "#28465f"),
    r(0, y + 2, W, 2, "#102b45"),
    r(0, y + 4, W, 2, "#153551"),
    r(0, y + 6, W, Math.max(1, front - y - 8), "#102c45"),
    r(0, front - 3, W, 1, "#1a3856"),
    r(Math.round(W * 0.16), y + 6, Math.round(W * 0.50), 3, "#2686bc1c"),
    r(Math.round(W * 0.23), y + 7, Math.round(W * 0.36), 2, "#319ed524"),
    r(Math.round(W * 0.30), y + 8, Math.round(W * 0.22), 1, "#43b3e330"),
    r(Math.round(W * 0.64), y + 8, Math.round(W * 0.23), 2, "#8b74d420"),
    r(6, layout.base, 32, 2, "#020c1ecc"),
    r(layout.cooler.x - 2, layout.base, 24, 2, "#020c1ecc"),
    r(layout.rackX - 2, layout.base, layout.rackW + 4, 2, "#020c1ecc"),
    // Keep the original edge color; only double its former two-point height.
    r(0, front, W, 4, "#081b32").id("office-floor-front"),
  ];
  out.push(div().id("office-floor").absolute().left(0).top(0).w(W).h(bottom).children(pixels));
}

function pixelOfficeSky(out, wn, A, phase, index) {
  const { w, h } = wn;
  // Pre-coordinated pixel shading: no color parsing/mixing during native render.
  out.push(r(0, 0, w, Math.min(6, h), A.sky[0]));
  for (let band = 0; band < A.sky.length; band++) {
    const y = 6 + Math.floor((h - 6) * band / A.sky.length);
    const end = 6 + Math.floor((h - 6) * (band + 1) / A.sky.length);
    out.push(r(0, y, w, Math.max(0, end - y), A.sky[band]));
  }

  // Slow, visible drift; only each cloud's native parent position animates.
  // Animate a normally positioned child: native motion values are not zoom-scaled.
  for (const [bank, fraction, left, top] of [
    [0, 0.40, w * 0.015, h * 0.12],
    [1, 0.33, w * 0.76, h * 0.23],
    [2, 0.09, w * 0.08, h * 0.43],
  ]) {
    const pixels = [], scale = w * fraction / CLOUD_ART.wall.width;
    const width = Math.round(CLOUD_ART.wall.width * scale), height = Math.round(CLOUD_ART.wall.height * scale);
    cloudPixels(pixels, scale, phase.name === "day" ? A.windowCloud : A.cloud, A.cloudRim);
    out.push(div().id(`office-cloud-${index}-${bank}`).absolute().left(Math.floor(left)).top(Math.floor(top)).w(width + 15).h(height)
      .opacity(phase.name === "dawn" || phase.name === "dusk" ? 0.85 : 1)
      .child(div().id(`office-cloud-motion-${index}-${bank}`).absolute().left(0).top(0).w(width).h(height).children(pixels)
         .loop("left", { from: 0, to: 14, period: 22000 + index * 11000 + bank * 7000, easing: "ease-in-out" })));
  }

  // Fine warm cirrus edges across the upper panes at dawn and dusk.
  if (phase.name === "dawn" || phase.name === "dusk") {
    for (let step = 0; step < 14; step++) {
      const x = Math.floor(w * 0.10 + step * w * 0.055);
      const y = Math.floor(h * 0.36 + Math.sin(step * 0.30 + index) * h * 0.07);
      out.push(r(x, y, 3, 1, A.cloudRim + "99"), r(x, y + 1, 4, 2, A.cloud[3] + "66"));
    }
  }

  // Two stable depth layers behind the six interactive foreground buildings.
  for (const [layer, towers] of OFFICE_CITY_DEPTH.entries()) {
    for (const [left, span, rise, spire] of towers) {
      const width = Math.max(2, Math.round(w * span)), x = Math.round(w * left);
      const height = Math.round(h * rise);
      const y = h - height;
      out.push(r(x, y, width, height, layer ? A.middle : A.far));
      if (layer && width >= 6) {
        out.push(r(x + width - 2, y + 2, 2, Math.max(1, height - 2), A.side + "55"),
          r(x + 1, y - 2, Math.max(2, width - 3), 2, A.middle));
      }
      if (spire) {
        out.push(r(x + Math.floor(width / 2), y - 5, 1, 5, layer ? A.middle : A.far));
      }
      if (layer && width >= 4) {
        // A few larger, subdued rear windows instead of dense tiny pinstripes.
        for (const floor of [0.30, 0.58, 0.82]) {
          out.push(r(x + 2, y + Math.round(height * floor), 2, 3,
            phase.name === "day" ? A.unlit + "99" : A.window + "66"));
        }
      }
    }
  }
}

function pixelOfficeCelestial(out, wn, wins, phase) {
  const span = wins.reduce((total, window) => total + Math.max(1, window.w - 20), 0);
  let along = (0.10 + phase.progress * 0.85) * span;
  const target = wins.find(window => {
    if (along <= Math.max(1, window.w - 20)) return true;
    along -= Math.max(1, window.w - 20);
    return false;
  }) ?? wins[wins.length - 1];
  if (target.seed !== wn.seed) return;

  const cx = Math.floor(10 + Math.min(along, Math.max(1, wn.w - 20)));
  const twilight = phase.name === "dawn" || phase.name === "dusk";
  const cy = Math.floor(wn.h * (twilight
    ? (phase.name === "dusk" ? 0.86 : 0.67) - Math.sin(Math.PI * phase.progress) * 0.10
    : 0.18 + (1 - Math.sin(Math.PI * phase.progress)) * 0.13));
  const night = phase.name === "night", radius = Math.min(9, Math.max(4, Math.floor(wn.w * 0.10)));
  if (twilight) {
    out.push(...ellipse(cx, cy, radius * 3, radius * 2, "#ffd18d18"),
      ...ellipse(cx, cy, radius * 2, radius * 1.5, "#ffd18d22"));
  } else {
    out.push(...ellipse(cx, cy, radius + 2, radius + 2, "#fff0a505"),
      ...ellipse(cx, cy, radius + 1, radius + 1, "#fff0a508"));
  }
  // A crescent is a cut-out pixel mask, not a sky-colored disc over the clouds.
  // Emit horizontal runs instead of hundreds of individual pixel elements.
  for (let y = -radius; y <= radius; y++) {
    let start = null;
    for (let x = -radius; x <= radius + 1; x++) {
      const circle = x <= radius && x * x + y * y <= radius * radius;
      const cutout = night && (x - radius * 0.60) ** 2 + (y + radius * 0.30) ** 2 < radius * radius * 0.83;
      if (circle && !cutout && start === null) start = x;
      if ((!circle || cutout) && start !== null) {
        out.push(r(cx + start, cy + y, x - start, 1, night ? "#f7e9a0" : y > radius * 0.5 ? "#ffc76b" : "#ffe68e"));
        start = null;
      }
    }
  }
}

function pixelOfficeBuilding(out, building, A, phase, space, blockedColor, index) {
  const { x, y, w, h, i } = building;
  const status = space?.status, top = building.roofH, mid = Math.floor(w / 2);
  const pixels = [r(0, top, w, h - top, building.facade === 2 ? A.side : A.face),
    r(0, top, 1, h - top, A.edge),
    r(Math.max(0, w - 3), top, Math.min(3, w), h - top, A.side),
    r(0, top, w, 1, A.roof)];

  // Each roof is specified by the composition, not by a repeating index rule.
  if (building.roof === "spire") {
    pixels.push(r(mid, 0, 1, top, "#c4d7e5"),
      r(Math.max(0, mid - 1), Math.floor(top * 0.43), Math.min(3, w), Math.ceil(top * 0.57), A.roof),
      r(Math.max(0, mid - 2), Math.floor(top * 0.65), Math.min(5, w), Math.ceil(top * 0.35), A.edge),
      r(1, top - 3, Math.max(1, w - 2), 3, A.roof),
      r(0, top - 1, w, 1, A.edge));
  } else if (building.roof === "antenna") {
    pixels.push(r(mid, 0, 1, top - 1, A.side), r(Math.max(0, mid - 3), 2, 1, top - 2, A.side),
      r(1, top - 3, Math.max(1, w - 2), 3, A.roof), r(1, top - 1, Math.max(1, w - 2), 1, A.edge));
  } else if (building.roof === "terrace") {
    pixels.push(r(0, top - 3, Math.max(1, w - 2), 2, A.roof),
      r(1, top - 1, Math.max(1, w - 1), 1, A.edge));
  } else if (building.roof === "setback") {
    pixels.push(r(2, top - 3, Math.max(1, w - 4), 3, A.face), r(mid, 0, 1, top - 2, A.edge));
  } else if (building.roof === "crown") {
    pixels.push(r(2, top - 3, Math.max(1, w - 4), 2, A.edge),
      r(mid, 0, 1, 2, A.side), r(0, top - 1, w, 1, A.roof));
  }
  if (building.roof === "flat" || building.roof === "terrace") {
    pixels.push(r(Math.max(1, w - 6), top - 5, Math.min(4, w - 2), 3, A.side),
      r(Math.max(1, w - 6), top - 5, Math.min(4, w - 2), 1, A.edge));
  }
  if (w >= 12) {
    pixels.push(r(w - 3, top + 1, 1, h - top - 1, A.edge + "66"),
      r(w - 2, top + 1, 2, h - top - 1, A.side));
  }
  // Reserve masonry first. Small sidebars lose bays before they lose the gaps.
  const columns = Math.min(building.windowColumns, Math.max(1, Math.floor((w - 4) / 4)));
  const floors = Math.min(building.windowFloors, Math.max(1, Math.floor((h - top - 4) / 6)));
  const cellW = Math.max(1, w - 4) / columns, cellH = Math.max(1, h - top - 4) / floors;
  const windowW = Math.max(1, Math.min(3, Math.floor(cellW) - 2));
  const windowH = Math.max(1, Math.min(6, Math.floor(cellH) - 3));
  // Stable seeded selection scatters a quarter of the bays without reshuffling
  // when the scene refreshes or the time-of-day palette changes.
  const windowCount = columns * floors;
  const blinkingWindows = new Set(Array.from({ length: windowCount }, (_, bay) => bay)
    .sort((a, b) => rnd(index * 101 + a) - rnd(index * 101 + b))
    .slice(0, Math.ceil(windowCount / 4)));
  for (let column = 0; column < columns; column++) {
    const left = 2 + Math.round((column + 0.5) * cellW - windowW / 2);
    for (let floor = 0; floor < floors; floor++) {
      const y = top + 2 + Math.round((floor + 0.5) * cellH - windowH / 2);
      const occupied = OFFICE_FACADE_LIGHTS[index][floor]?.[column] === "1";
      const lit = occupied && (phase.name === "day" ? (floor * 3 + column + i) % 19 === 0
        : phase.name !== "dawn" || (floor + column + i) % 3 !== 0);
      // Each bay has its own dark lintel, sill and side reveal. They do not
      // connect into continuous glass strips between floors.
      pixels.push(r(left - 1, y - 1, windowW + 1, windowH + 2, A.side)
        .id(`office-city-recess-${index}-${column}-${floor}`));
      const light = r(left, y, windowW, windowH, lit ? A.hotWindow : A.unlit)
        .id(`office-city-light-${index}-${column}-${floor}`);
      const windowPixels = [light];
      if (lit && windowW >= 2 && windowH >= 3) {
        windowPixels.push(r(left + 1, y + 1, windowW - 1, windowH - 2, A.window));
      }
      // Animate the same scattered bays regardless of time-of-day lighting.
      // Unlit glass fades too; a lit pane and its core always fade together.
      const bay = floor * columns + column;
      if (blinkingWindows.has(bay)) {
        pixels.push(div().absolute().left(0).top(0).w(w).h(h)
          .id(`office-window-blink-${index}-${column}-${floor}`).children(windowPixels)
          .loop("opacity", { from: bay % 2 ? 1 : 0.2, to: bay % 2 ? 0.2 : 1,
            period: 2000 + (index * 137 + bay * 173) % 1600, easing: "ease-in-out" }));
      } else {
        pixels.push(...windowPixels);
      }
    }
  }
  if (space?.active) pixels.push(r(0, top, w, 1, "#82aaff"));
  if (status === "blocked") {
    pixels.push(r(mid, -2, 2, 2, blockedColor)
      .loop("opacity", { from: 0.25, to: 1, period: 1100, easing: "ease-in-out" }));
  } else if (status === "done") {
    pixels.push(r(mid, -2, 2, 2, "#addb67"));
  }
  out.push(div().id(`office-building-${index}`).absolute().left(x).top(y).w(w).h(h).children(pixels));
}

function pixelOfficeFinish(out, wn, A) {
  const {x,y,w,h}=wn;
  const frame = [];
  // Paint only the surround. A filled rectangle here would cover the scene
  // because these frame elements are painted after the outdoor artwork.
  for (const [inset, color] of [[7, "#040b18"], [6, "#121d3c"], [5, "#292e53"], [3, "#080d23"], [2, "#11152e"]]) {
    frame.push(r(x-inset,y-inset,w+inset*2,inset,color),
      r(x-inset,y+h,w+inset*2,inset,color),
      r(x-inset,y,inset,h,color),r(x+w,y,inset,h,color));
  }
  // Deep, dark recesses make the sky read as *outside* a solid office wall.
  frame.push(
    r(x-2,y-2,w+4,1,"#8063c8"),
    r(x-2,y-2,1,h+4,"#6654a9"),
    r(x,y,w,1,"#6580ba"),
    r(x,y,1,h,"#47589b"),
    r(x+w,y,1,h,"#423c79"),
    r(x-8,y+h+4,w+16,7,"#0b1630"),
    r(x-8,y+h+4,w+16,1,"#7c83ce"),
    r(x-6,y+h+5,w+12,1,"#3f69ad"),
    r(x-6,y+h+7,w+12,1,"#293e64")
  );
  out.push(div().id("office-panorama-frame").absolute().left(0).top(0).w(x+w+8).h(y+h+12).children(frame));
}

// opts: { music, now (Date), spaces: [{ id, name, status, active }], needYou, load, shipped, droop }.
// A boolean is the old signature (music playing).
export function scene(W, H, opts = {}) {
  if (typeof opts === "boolean") opts = { music: opts };
  const blockedColor = theme().blocked;
  const Lo = sceneLayout(W, H);
  // Fill the exact viewport width and height; only artwork positions use the pixel grid.
  const { yH, base, wins, buildings } = Lo;
  const now = opts.now ?? new Date();
  const ph = phaseOf(now);
  const L = [];

  const A = OFFICE_ART[ph.name];
  pixelOfficeWall(L,W,yH,A,wins);
  ceilingLights(L,W,wins);
  timeAndWeather(L,W,yH,wins,now,opts);
  pixelOfficeFloor(L,W,H * 0.3,Lo);

  // Each opening owns its complete outdoor layer, clipped natively before
  // the frame pass. No cloud, skyline, reflection or celestial body can leak.
  const spaceList = opts.spaces ?? [];
  for (const wn of wins) {
    if (wn.w <= 0 || wn.h <= 0) continue;
    const outdoor = [];
    pixelOfficeSky(outdoor,wn,A,ph,wins.indexOf(wn));
    if (ph.name === "night" || ph.name === "dusk") {
      const stars = ph.name === "night" ? OFFICE_STARS : OFFICE_STARS.slice(0, 10);
      for (const [star, [left, top]] of stars.entries()) {
        const x = Math.round(wn.w * left), y = Math.round(wn.h * top);
        const light = r(x, y, 1, 1, star % 3 ? "#4c9ad8" : "#f4e2ad");
        outdoor.push(star % 6 === 0
          ? light.loop("opacity", { from: 0.18, to: 0.85, period: 2700 + star * 530, easing: "ease-in-out" })
          : light.opacity(0.6));
      }
    }
    pixelOfficeCelestial(outdoor, wn, wins, ph);
    for (const [index, building] of buildings.entries()) {
      if (building.seed !== wn.seed) continue;
      pixelOfficeBuilding(outdoor, { ...building, x: building.x - wn.x, y: building.y - wn.y },
        A, ph, spaceList[index], blockedColor, index);
    }
    L.push(div().id(`office-window-${wn.seed}`).absolute().left(wn.x).top(wn.y).w(wn.w).h(wn.h)
      .overflow_hidden().children(outdoor));
  }
  for (const wn of wins) pixelOfficeFinish(L,wn,A);

  // The water cooler stands on the baseboard, left of the server rack; a bubble rises in its jug now and then.
  const cw = Lo.cw;
  L.push(r(cw + 2, base - 54, 16, 22, "#6fa8d6"), r(cw + 4, base - 52, 4, 10, "#a9d0ee"), r(cw, base - 32, 20, 32, "#b7bfd6"), r(cw, base - 32, 20, 4, "#d3d8ea"), r(cw + 8, base - 24, 4, 4, "#e8744f"),
    // Loop values are kept small and relative to a normally placed lane: Herdr doesn't scale loop values by the zoom, so a loop over
    // absolute wall heights drifts (at zoom 1.2 this bubble floated a jug's height above the cooler).
    div().absolute().left(cw + 10).top(base - 52).w(2).h(18).child(r(0, 16, 2, 2, "#e6f2fb").loop("top", { from: 16, to: 0, period: 2600, easing: "ease-in" })));

  // The plant in the left corner is a little potted tree that grows with the work shipped today: a sapling with one leafy crown,
  // then a new branch with its own cluster of leaves at 1, 4, 8, 13, 19 and 26 tasks, and pink blossoms from 30. While someone has
  // waited on you for a long time it droops: the branches sag and the leaves yellow.
  const shipped = Math.max(0, opts.shipped ?? 0), droop = Boolean(opts.droop);
  const bark = "#6b4a32", barkHi = "#8a6444";
  const dark = droop ? "#6e7a3a" : "#2f6e3b", mid = droop ? "#7d8a40" : "#3a8247", lite = droop ? "#a3a852" : "#5fb06b";
  const px = 6, sag = droop ? 3 : 0, tx = px + 12;
  // [from x, from y, tip x, tip y, crown size] relative to the pot's left edge and the baseboard; the first is the crown.
  const BRANCHES = [[tx, -40, tx + 1, -50, 3], [tx, -30, px + 1, -36, 2], [tx + 2, -33, px + 21, -39, 2], [tx, -42, px + 1, -50, 2],
    [tx + 2, -45, px + 22, -53, 2], [tx, -50, px + 5, -60, 2], [tx + 2, -52, px + 20, -63, 2]];
  const STEPS = [1, 4, 8, 13, 19, 26], grown = 1 + STEPS.filter((n) => shipped >= n).length;
  // the trunk, a touch thicker at the base
  L.push(r(tx, base - 40, 3, 22, bark), r(tx, base - 40, 1, 22, barkHi), r(tx - 1, base - 22, 5, 4, bark));
  const crowns = [];
  BRANCHES.slice(0, grown).forEach(([fx, fy, ex, ey, size], i) => {
    const ty = base + ey + (i ? sag * (i % 2 ? 1 : 2) : sag);
    // the branch: 2px steps from the trunk out to its tip
    if (i) {
      const n = Math.max(Math.abs(ex - fx), Math.abs(ey - fy)) / 2;
      for (let k = 0; k <= n; k++) L.push(r(Math.round(fx + ((ex - fx) * k) / n), Math.round(base + fy + ((ty - base - fy) * k) / n), 2, 2, bark));
    }
    crowns.push([ex, ty, size, i]);
  });
  // leafy clusters: a dark rounded blob, a mid layer and a few light leaves on top, bigger for the crown
  for (const [cxp, cyp, size, i] of crowns) {
    const w = size === 3 ? 16 : 11, h = size === 3 ? 12 : 9, x = cxp - Math.floor(w / 2), y = cyp - Math.floor(h / 2);
    L.push(r(x + 2, y, w - 4, h, dark), r(x, y + 2, w, h - 4, dark), r(x + 2, y + 1, w - 5, h - 4, mid), r(x + 1, y + 3, w - 4, h - 6, mid),
      r(x + 3, y + 1, 3, 2, lite), r(x + w - 6, y + 3, 3, 2, lite), r(x + 4 + (i % 3), y + h - 4, 2, 2, lite));
    if (shipped >= 30 && !droop) L.push(r(x + 2 + ((i * 5) % (w - 4)), y + 1 + (i % 2) * 3, 3, 3, "#ecc48d").loop("opacity", { from: 0.55, to: 1, period: 1600 + i * 170, easing: "ease-in-out" }));
  }
  // Taller terracotta pot, with a stepped taper and warm reflected light.
  // Growth thresholds, branches, foliage and drooping above remain unchanged.
  L.push(r(px + 2, base - 24, 24, 4, "#b16a34"), r(px + 2, base - 24, 24, 1, "#eead53"),
    r(px + 4, base - 20, 20, 18, "#a05c2c"), r(px + 5, base - 20, 2, 17, "#824b2b"),
    r(px + 6, base - 2, 16, 2, "#663d29"), r(px + 20, base - 20, 4, 17, "#8a4d2b"),
    r(px + 12, base - 16, 5, 10, "#c77d35"), r(px + 11, base - 14, 2, 6, "#c77d35"),
    r(px + 14, base - 16, 2, 3, "#d58c3c"));

  // The tech corner, with the office's load on the rack.
  L.push(...ledWall(Lo.rackX, Lo.rackW, base, Boolean(opts.music), Math.max(0, opts.load ?? 0)));

  // The remainder of the legacy scene coordinate space stays transparent.

  return div().absolute().left(0).top(0).w(W).h(H).overflow_hidden().children(L);
}

// Where each desk stands: x as a fraction of the width, y of the floor. Two staggered columns.
export const SLOTS = [
  [0.27, 0.0], [0.74, 0.1], [0.27, 0.62], [0.74, 0.72], [0.27, 1.0], [0.74, 1.0],
];
