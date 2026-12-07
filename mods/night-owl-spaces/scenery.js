// Decorative architecture only: no app data, event handlers, timers or images.
import { div, View } from "gpui-kit";

const P = {
  recess: "#06101f", edge: "#274a84", gold: "#ffcf53",
};
const r = (x, y, w, h, color) => div().absolute().left(x).top(y).w(w).h(h).bg(color);

export function sceneryLayout(width, height, collapsed = false) {
  const stationHeight = collapsed || height < 300 ? 0
    : Math.round(Math.min(190, width * 0.49, height * 0.30));
  return { width, height, stationHeight, workspaceHeight: Math.max(0, height - stationHeight) };
}

// Retained native children isolate static artwork from frequent navigation
// invalidations. Only viewport changes rebuild these descriptions.
export class WorkspaceArchitecture extends View {
  init(size) { this.size = size; }
  update(size) { this.size = size; }
  render() { return workspaceArchitecture(this.size.width, this.size.height); }
}

export class SubwayStation extends View {
  init(size) { this.size = size; }
  update(size) { this.size = size; }
  render() { return subwayStation(this.size.width, this.size.height); }
}

export function workspaceArchitecture(width, height, opening = null) {
  const out = [r(0, 0, width, height, "#071b31")];
  // Full-width mortar runs and staggered joints make one wall, not side panels.
  for (let row = 0, y = 9; y + 15 < height; row++, y += 16) {
    out.push(r(0, y, width, 1, "#22436b40"));
    for (let joint = 8 + (row % 2) * 18; joint < width; joint += 36) {
      const hidden = opening && joint >= opening.x && joint + 1 <= opening.x + opening.w &&
        y + 1 >= opening.y && y + 16 <= opening.y + opening.h;
      if (!hidden) {
        out.push(r(joint, y + 1, 1, 15, "#1d3b6240"));
      }
    }
  }
  // Lower service pipes disappear behind the foreground station beam.
  if (height > 440 && width > 200) {
    for (const [index, x] of [width - 30, width - 15].entries()) {
      out.push(r(x, height - 158, 8, 151, P.recess).id(`workspace-pipe-${index}`),
        r(x + 1, height - 157, 5, 150, "#16345a"), r(x + 1, height - 157, 2, 150, P.edge + "80"));
      for (const y of [height - 154, height - 80, height - 19]) {
        out.push(r(x - 1, y, 10, 5, "#192d52"), r(x - 1, y, 10, 1, "#526298"));
      }
    }
  }
  if (height > 200) {
    for (const [rise, color] of [[56, "#3325560c"], [32, "#53318b15"], [12, "#713cac24"]]) {
      for (const right of [false, true]) {
        out.push(r(right ? width * 0.78 : 0, Math.max(0, height - rise), width * 0.22, Math.min(rise, height), color));
      }
    }
    out.push(r(width * 0.30, Math.max(0, height - 92), width * 0.40, Math.min(92, height), "#12366415"));
  }
  return div().id("workspace-architecture").absolute().left(0).top(0).w(width).h(height)
    .overflow_hidden().children(out);
}

const LETTERS = {
  P: ["110", "101", "110", "100", "100"], I: ["111", "010", "010", "010", "111"],
  X: ["101", "101", "010", "101", "101"], E: ["111", "100", "110", "100", "111"],
  L: ["100", "100", "100", "100", "111"], H: ["101", "101", "111", "101", "101"],
  Q: ["111", "101", "101", "111", "001"], " ": ["000", "000", "000", "000", "000"],
};

function stationSign(draw, out) {
  out.push(draw(75, 49, 110, 31, "#020d1b").id("subway-station-sign"), draw(73, 51, 114, 27, "#397aa0"),
    draw(75, 52, 110, 25, "#061a2a"), draw(77, 53, 106, 1, "#b2dbda"),
    draw(77, 76, 106, 1, "#d6ab4c"), draw(78, 55, 17, 19, "#0c3750"),
    draw(82, 57, 9, 11, "#d1eff4"), draw(83, 58, 7, 5, "#183854"),
    draw(81, 68, 3, 3, "#d1eff4"), draw(89, 68, 3, 3, "#d1eff4"),
    draw(84, 65, 2, 2, "#1e6585"), draw(88, 65, 2, 2, "#1e6585"));
  for (const [index, letter] of [..."PIXEL HQ"].entries()) {
    for (const [y, row] of LETTERS[letter].entries()) {
      for (let x = 0; x < row.length;) {
        if (row[x] === "0") { x++; continue; }
        let end = x + 1;
        while (end < row.length && row[end] === "1") end++;
        out.push(draw(99 + index * 10 + x * 2, 60 + y * 2, (end - x) * 2, 2, P.gold));
        x = end;
      }
    }
  }
}

function stationEngineer(draw, out) {
  // Layer the seated figure: outlined hoodie, folded sleeves, bent knees and
  // sneakers, then a stepped face and over-ear headphones rather than a box head.
  out.push(draw(112, 117, 22, 25, "#061120").id("subway-engineer"),
    draw(111, 120, 24, 19, "#132a40"), draw(109, 124, 7, 13, "#1d354b"),
    draw(111, 125, 2, 10, "#31495b"), draw(115, 122, 4, 15, "#0b1e32"),
    draw(119, 123, 11, 15, "#193247"), draw(120, 125, 1, 6, "#748080"),
    draw(125, 124, 1, 6, "#748080"), draw(117, 135, 12, 2, "#0b1b2e"),
    draw(130, 122, 7, 14, "#10273b"), draw(132, 124, 2, 7, "#2e4658"),
    draw(117, 139, 21, 8, "#12273d"), draw(119, 146, 7, 16, "#203d55"),
    draw(131, 145, 7, 17, "#172f47"), draw(121, 148, 2, 9, "#35536a"),
    draw(134, 148, 1, 10, "#2e465e"), draw(119, 159, 7, 2, "#101f34"),
    draw(116, 161, 11, 4, "#091421"), draw(130, 161, 11, 4, "#091421"),
    draw(117, 164, 10, 1, "#899ba6"), draw(131, 164, 10, 1, "#899ba6"),
    draw(120, 161, 4, 1, "#657a8c"), draw(134, 161, 4, 1, "#657a8c"),
    draw(122, 116, 8, 7, "#c38e53"), draw(124, 118, 5, 4, "#e7b574"),
    draw(118, 101, 15, 18, "#b17a45").id("subway-engineer-face"), draw(120, 104, 13, 13, "#e9b976"),
    draw(122, 105, 10, 11, "#f5cd91"), draw(122, 117, 9, 3, "#e7b574"),
    draw(133, 111, 1, 2, "#f5cd91"), draw(128, 112, 1, 2, "#ce9b65"),
    draw(124, 107, 3, 1, "#513b2b"), draw(130, 107, 3, 1, "#513b2b"),
    draw(125, 109, 1, 2, "#142235"), draw(131, 109, 1, 2, "#142235"),
    draw(128, 116, 3, 1, "#8e6243"), draw(118, 99, 12, 3, "#6b4c2e"),
    draw(116, 102, 17, 4, "#34291f"), draw(120, 102, 10, 1, "#8d6234"),
    draw(116, 106, 5, 7, "#34291f"), draw(122, 104, 10, 2, "#523821"),
    draw(115, 102, 2, 9, "#45afc4"), draw(117, 100, 11, 1, "#56a8bd"),
    draw(112, 109, 7, 9, "#071b2d"), draw(113, 108, 5, 11, "#1b5d78"),
    draw(114, 110, 3, 7, "#38b1ca").id("subway-engineer-headphones"), draw(115, 111, 1, 5, "#8cdeea"),
    draw(117, 117, 5, 1, "#32657b"), draw(120, 118, 4, 1, "#5a8391"),
    draw(114, 134, 6, 3, "#465264"), draw(120, 132, 11, 4, "#d7a26b"),
    draw(122, 132, 9, 1, "#f5cd91"), draw(130, 132, 10, 3, "#ecc18a"),
    draw(126, 124, 26, 14, "#65849c"), draw(127, 125, 24, 11, "#b7cedc"),
    draw(128, 126, 22, 1, "#e3edf0"), draw(150, 126, 1, 10, "#8ba9bf"),
    draw(125, 138, 29, 2, "#62758b"), draw(128, 139, 23, 1, "#9baebb"),
    draw(137, 129, 4, 4, "#edf2e6"), draw(138, 128, 2, 1, "#edf2e6"));
  out.push(draw(128, 126, 21, 10, "#e3f6ff18").id("subway-laptop-light")
    .loop("opacity", { from: 0.35, to: 0.8, period: 6300, easing: "ease-in-out" }),
    draw(125, 109, 7, 1, "#e9b976").id("subway-engineer-blink")
      .loop("opacity", { from: 0, to: 0.65, period: 11000, easing: "ease-in-out" }));
}

function stationTunnel(draw, out) {
  // Darkness supplies the depth; only a few steady lights locate the ceiling.
  for (const [row, offset] of [0, -8].entries()) {
    for (const [index, [x, y]] of [[240, 111], [254, 99], [278, 79], [311, 56]].entries()) {
      out.push(draw(x - 1, y + offset - 1, 3, 3, "#7b329618"),
        draw(x, y + offset, 1, 1, "#85479c").id(`subway-tunnel-light-${row}-${index}`));
    }
  }
}

function stationTrain(draw, out) {
  const roof = x => 116 - (x - 239) * 41 / 59;
  const floor = x => 126 + (x - 239) * 15 / 59;
  // One solid perspective silhouette. Horizontal runs join every window and
  // door, rather than building the side from disconnected vertical blocks.
  const body = [];
  for (let y = 75; y <= 141; y++) {
    const left = Math.ceil(y < 116 ? 239 + (116 - y) * 59 / 41
      : y > 126 ? 239 + (y - 126) * 59 / 15 : 239);
    const previous = body.at(-1);
    if (previous && previous[0] === left) previous[3]++;
    else body.push([left, y, 299 - left, 1]);
  }
  for (const [x, y, w, h] of body) {
    if (w > 0) out.push(draw(x, y, w, h, "#12577f"));
  }
  // Unbroken roof and sill contours follow the same two straight lines.
  for (let x = 239; x < 299; x += 3) {
    out.push(draw(x, Math.round(roof(x)), 3, 2, "#65bdd6"),
      draw(x, Math.round(floor(x)) - 4, 3, 1, "#6b9ca8"),
      draw(x, Math.round(floor(x)), 3, 2, "#061426"));
  }
  for (const [index, [x, w]] of [[260, 5], [282, 7]].entries()) {
    const top = Math.round(roof(x)) + 4, bottom = Math.round(floor(x)) - 5;
    out.push(draw(x, top, w, bottom - top, "#0b3c60").id(`subway-train-side-door-${index}`),
      draw(x + 1, top + 1, 1, bottom - top - 2, "#39799a"),
      draw(x + w - 1, top + 1, 1, bottom - top - 2, "#062c47"),
      draw(x + w - 2, bottom - 6, 1, 2, "#b6ccd3"));
  }
  for (const [index, [x, w]] of [[241, 1], [244, 1], [247, 2], [251, 2], [256, 3],
    [262, 3], [269, 4], [276, 4], [284, 5], [292, 5]].entries()) {
    const top = roof(x), height = floor(x) - top;
    const y = Math.round(top + Math.max(2, height * 0.14)), h = Math.max(2, Math.round(height * 0.36));
    out.push(draw(x - 1, y - 1, w + 2, h + 2, "#042337"),
      draw(x, y, w, h, index < 3 ? "#8265a9" : "#56b1cf")
        .id(`subway-train-side-glass-${index}`));
    if (w >= 3) out.push(draw(x + 1, y + 1, 1, h - 2, "#a4e4e9"));
  }
  // A broad, stepped cab nose, with side shading and three front panes.
  out.push(draw(298, 78, 54, 63, "#062943").id("subway-train"),
    draw(306, 72, 37, 2, "#7bc9db"), draw(302, 74, 45, 3, "#3895bb"),
    draw(299, 77, 51, 3, "#65bdd3"), draw(301, 80, 49, 57, "#17517b"),
    draw(299, 82, 3, 54, "#0e4166"), draw(349, 82, 3, 54, "#052c4d"),
    draw(303, 80, 44, 1, "#8bd4df"), draw(314, 81, 23, 7, "#081d30"),
    draw(316, 82, 19, 4, "#edb42b"), draw(318, 83, 15, 2, "#ffe595"),
    draw(318, 89, 15, 49, "#104468"), draw(319, 90, 1, 47, "#5595b2"),
    draw(331, 90, 1, 47, "#082b47"), draw(328, 119, 1, 4, "#a0c3cc"));
  for (const [x, w] of [[303, 12], [321, 9], [335, 12]]) {
    out.push(draw(x, 91, w, 25, "#03182c"), draw(x + 1, 92, w - 2, 22, "#174a70"),
      draw(x + 2, 93, 1, 19, "#92d9e4"), draw(x + 3, 96, 2, 3, "#b4e9ed55"),
      draw(x + 5, 99, 2, 4, "#b4e9ed44"), draw(x + 2, 113, w - 4, 1, "#15394f"));
  }
  out.push(draw(302, 117, 15, 2, "#64a6bf"), draw(334, 117, 14, 2, "#64a6bf"),
    draw(302, 132, 46, 2, "#b29d43"), draw(303, 135, 44, 1, "#28627e"),
    draw(304, 139, 43, 5, "#082136"), draw(308, 144, 35, 4, "#06182b"),
    draw(309, 148, 8, 4, "#020d1b"), draw(336, 148, 8, 4, "#020d1b"),
    draw(323, 142, 10, 5, "#2b3c4e"), draw(326, 146, 5, 4, "#111f32"),
    draw(327, 147, 3, 1, "#627383"),
    draw(308, 136, 7, 1, "#052138").id("subway-train-cab-vent"),
    draw(320, 136, 7, 1, "#052138"), draw(335, 136, 7, 1, "#052138"));
  // Stepped circular lamps, not square yellow panels.
  for (const x of [309, 341]) {
    out.push(draw(x - 6, 120, 12, 12, "#f8c23912"),
      draw(x - 4, 122, 8, 8, "#e2a52e"), draw(x - 3, 121, 6, 10, "#d49424"),
      draw(x - 3, 123, 6, 6, "#ffdb6b"), draw(x - 2, 122, 4, 8, "#ffdb6b"),
      draw(x - 2, 124, 4, 4, "#fff1bb"), draw(x - 1, 123, 2, 6, "#fff1bb"));
  }
  out.push(draw(302, 120, 46, 13, "#ffd34f0d").id("subway-train-headlight")
    .loop("opacity", { from: 0.55, to: 0.85, period: 9000, easing: "ease-in-out" }));
}

function stationArch(draw, out, x, width, index) {
  const center = x + width / 2, radius = width / 2;
  const innerRadius = radius - 7;
  // Four-point scan bands follow an ellipse instead of six large stair steps.
  // Only the ring is shaded; its opening stays dark.
  out.push(draw(x + 7, 74, width - 14, 61, index ? "#020d20" : "#0b1932"));
  for (let y = 27; y < 75; y += 4) {
    const outerHalf = radius * Math.sqrt(Math.max(0, 1 - ((74 - y - 2) / 47) ** 2));
    const innerHalf = y + 2 < 33 ? 0
      : innerRadius * Math.sqrt(Math.max(0, 1 - ((74 - y - 2) / 41) ** 2));
    const left = Math.round(center - outerHalf), right = Math.round(center + outerHalf);
    if (innerHalf < 1) {
      out.push(draw(left, y, right - left, 4, "#3b4860"),
        draw(left, y, right - left, 1, "#56627a"));
    } else {
      const innerLeft = Math.round(center - innerHalf), innerRight = Math.round(center + innerHalf);
      out.push(draw(left, y, Math.max(1, innerLeft - left), 4, "#3b4860")
        .id(`subway-arch-${index}-${y}`),
        draw(innerRight, y, Math.max(1, right - innerRight), 4, "#293b55"),
        draw(innerLeft, y, innerRight - innerLeft, 4, index ? "#020d20" : "#0b1932"),
        draw(innerLeft - 1, y, 1, 4, index ? "#4c5f80" : "#8b725a"),
        draw(innerRight, y, 1, 4, "#496080"));
    }
  }
  for (const angle of [0.35, 0.8, 1.25, 1.9, 2.35, 2.8]) {
    const jointX = Math.round(center + Math.cos(angle) * (radius - 3));
    const jointY = Math.round(74 - Math.sin(angle) * 44);
    out.push(draw(jointX, jointY, 1, 3, "#0c1a30"));
  }
  out.push(draw(center - 5, 27, 10, 7, "#4b5870").id(`subway-arch-keystone-${index}`),
    draw(center - 5, 27, 10, 1, "#778095"));
}

export function subwayStation(width, height) {
  const sx = width / 365, sy = height / 180;
  const draw = (x, y, w, h, color) => r(Math.round(x * sx), Math.round(y * sy),
    Math.max(1, Math.round((x + w) * sx) - Math.round(x * sx)),
    Math.max(1, Math.round((y + h) * sy) - Math.round(y * sy)), color);
  const out = [draw(0, 0, 365, 180, P.recess), draw(0, 20, 365, 114, "#09152d"),
    draw(238, 32, 127, 119, "#020d20")];
  // Restrained brick courses in the station, more visible than the workspace.
  for (let row = 0; row < 10; row++) {
    for (let column = 0; column < 10; column++) {
      const x = column * 24 - (row % 2) * 12, y = 23 + row * 11;
      // The opaque vault interior later covers these bricks completely.
      if (x >= 43 && x + 23 <= 209 && y >= 76 && y + 10 <= 134) continue;
      out.push(draw(Math.max(0, x), y, x < 0 ? 11 : 23, 1, "#19315a"),
        draw(Math.max(0, x), y, 1, 10, "#13264a"));
    }
  }
  for (const [index, [x, width]] of [[23, 204], [230, 135]].entries()) {
    stationArch(draw, out, x, width, index);
  }
  stationTunnel(draw, out);
  // Brickwork within the left vault, shaded by the sign and warm hanging lamps.
  out.push(draw(43, 76, 166, 58, "#0e1931"), draw(69, 87, 130, 45, "#46244e12"),
    draw(85, 103, 103, 30, "#65305f12"), draw(68, 45, 124, 39, "#2374ac0a"));
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 7; column++) {
      const x = 45 + column * 23 + (row % 2) * 9;
      if (x + 21 > 208) continue;
      out.push(draw(x, 79 + row * 11, 21, 1, "#29305270"),
        draw(x, 79 + row * 11, 1, 10, "#252c4b66"));
    }
  }
  out.push(draw(0, 134, 365, 46, "#172d43"));
  for (const [y, h, color] of [[137, 7, "#1b3345"], [144, 8, "#253b49"], [152, 10, "#263b48"], [162, 18, "#203448"]]) {
    out.push(draw(0, y, 365, h, color));
  }
  // Floor joints and restrained, warm pools of reflected lamp light.
  for (const y of [145, 156, 169, 179]) out.push(draw(0, y, 365, 1, "#07172a"));
  for (let x = 0; x < 365; x += 42) out.push(draw(x, 135, 1, 45, "#102135"));
  for (const x of [57, 192]) {
    out.push(draw(x, 146, 24, 30, "#db8a2720"), draw(x + 6, 148, 11, 27, "#ffc94a22"),
      draw(x - 4, 171, 32, 1, "#d39a4060"));
  }
  // Mask only the track bed beyond the diagonal platform edge. The original
  // paving remains visible all the way to that edge, including the old stripe.
  for (let y = 137; y < 180; y += 2) {
    const edge = 250 + Math.round((y - 137) * 1.85);
    out.push(draw(edge, y, 365 - edge, Math.min(2, 180 - y), "#020d1c"));
  }
  for (const y of [151, 163, 176]) {
    const x = 243 + Math.round((y - 137) * 1.85);
    out.push(draw(x + 9, y, Math.max(1, 365 - x - 9), 2, "#101a28").id(`subway-track-sleeper-${y}`));
  }
  for (let y = 137; y < 180; y += 2) {
    const x = 243 + Math.round((y - 137) * 1.85);
    out.push(draw(x + 10, y, 2, 2, "#58778d"));
    if (x + 33 < 365) out.push(draw(x + 32, y, 2, 2, "#42617b"));
  }
  stationTrain(draw, out);
  // Repeating wooden bench slats share one horizontal run per course.
  out.push(draw(61, 129, 119, 16, "#4b321f").id("subway-bench"));
  for (const y of [130, 134, 138]) out.push(draw(62, y, 117, 3, "#c17b28"), draw(63, y, 115, 1, "#f4b64a"));
  out.push(draw(59, 146, 124, 5, "#dda13a"), draw(60, 150, 122, 2, "#673d20"),
    draw(64, 151, 3, 12, "#102033"), draw(173, 151, 3, 12, "#102033"),
    draw(59, 141, 4, 13, "#223048"), draw(179, 141, 4, 13, "#223048"),
    draw(69, 123, 2, 23, "#26334a"), draw(170, 123, 2, 23, "#26334a"));
  // Foreground columns and their block plinths.
  for (const [index, x] of [23, 213].entries()) {
    out.push(draw(x, 73, 19, 86, "#273850").id(`subway-pillar-${index}`),
      draw(x + 19, 77, 4, 81, "#020d1c44"),
      draw(x + 1, 75, 2, 81, "#697084"), draw(x + 3, 75, 11, 81, "#37465c"),
      draw(x + 14, 75, 3, 81, "#27364d"), draw(x + 17, 75, 2, 81, "#102035"),
      draw(x + 5, 111, 1, 45, "#98857c33"),
      draw(x + 3, 139, 12, 1, "#15243b"), draw(x - 3, 70, 25, 5, "#4a5169"),
      draw(x - 4, 69, 27, 2, "#646b7e"), draw(x - 2, 74, 23, 3, "#293950"),
      draw(x - 4, 158, 27, 8, "#303c53"), draw(x - 4, 158, 27, 1, "#6a6c77"),
      draw(x - 3, 159, 2, 6, "#565d70"), draw(x + 20, 159, 3, 6, "#14243a"),
      draw(x - 4, 165, 27, 1, "#0a182c"),
      draw(x + 3, 84, 12, 25, "#0a1a30"), draw(x + 4, 85, 10, 23, "#367697"),
      draw(x + 5, 87, 8, 18, x < 100 ? "#d28a46" : "#805fb0"),
      draw(x + 7, 90, 4, 8, x < 100 ? "#f4d19a" : "#b399dc"));
  }
  // Small fox print at the entrance, picked out within the blue poster frame.
  out.push(draw(29, 91, 7, 8, "#ef9b4c"), draw(29, 89, 2, 3, "#ef9b4c"),
    draw(34, 89, 2, 3, "#ef9b4c"), draw(30, 95, 5, 4, "#ffe3b4"),
    draw(30, 93, 1, 1, "#17253b"), draw(34, 93, 1, 1, "#17253b"),
    draw(32, 96, 1, 1, "#17253b"), draw(29, 100, 7, 4, "#9c502f"));
  stationSign(draw, out);
  stationEngineer(draw, out);
  // Hanging lamps stay steady; the reflections, not each pixel, shimmer.
  for (const [x, y] of [[68, 37], [196, 42], [345, 43]]) {
    out.push(draw(x, 17, 1, y - 17, "#a07838"),
      draw(x - 14, y + 5, 28, 12, "#ed9a1518"), draw(x - 9, y + 7, 18, 8, "#ffc34124"),
      draw(x - 12, y, 25, 4, "#6e451c"), draw(x - 8, y - 4, 17, 4, "#946329"),
      draw(x - 10, y + 4, 21, 3, "#ffc747"), draw(x - 5, y + 7, 11, 2, "#fff0ab"));
  }
  // Beam connects the workspace wall to the station vault.
  out.push(draw(0, 0, 365, 19, "#07172d"), draw(0, 0, 365, 1, "#5b4e8e"),
    draw(0, 3, 365, 3, "#122e50"), draw(0, 7, 365, 6, "#10213b"),
    draw(0, 14, 365, 3, "#213a5a"), draw(0, 17, 365, 2, "#030d1e"),
    draw(44, 3, 41, 1, "#8356b3"), draw(131, 3, 91, 1, "#3385aa"),
    draw(295, 3, 44, 1, "#8356b3"));
  for (let x = 10; x < 365; x += 20) out.push(draw(x, 7, 1, 6, "#27415d"));
  out.push(draw(58, 169, 45, 1, "#ffca472b").id("subway-floor-shimmer")
    .loop("opacity", { from: 0.3, to: 0.65, period: 7100, easing: "ease-in-out" }));
  return div().id("pixel-hq-subway").relative().w(width).h(height).flex_none().overflow_hidden().children(out);
}
