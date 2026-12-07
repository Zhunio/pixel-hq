// Native decorative architecture: no app data, event handlers or redraw timers.
import { div, View } from "gpui-kit";

const P = {
  recess: "#06101f", edge: "#274a84", gold: "#ffcf53",
};
const r = (x, y, w, h, color) => div().absolute().left(x).top(y).w(w).h(h).bg(color);

export function sceneryLayout(width, height, collapsed = false) {
  const nookHeight = collapsed || height < 300 ? 0
    : Math.round(Math.min(190, width * 0.49, height * 0.30));
  return { width, height, nookHeight, workspaceHeight: Math.max(0, height - nookHeight) };
}

// Retained native children isolate static artwork from navigation invalidations.
export class WorkspaceArchitecture extends View {
  init(size) { this.size = size; }
  update(size) { this.size = size; }
  render() { return workspaceArchitecture(this.size.width, this.size.height); }
}

export class DeskNook extends View {
  init(size) { this.size = size; }
  update(size) { this.size = size; }
  render() { return deskNook(this.size.width, this.size.height); }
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
  // Lower service pipes disappear behind the foreground nook beam.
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
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  " ": [],
};

function nookSign(draw, out) {
  // A steady neon outline, not dozens of individual flickering pixels.
  out.push(draw(181, 17, 155, 38, "#b343ff0c"), draw(184, 20, 149, 32, "#bc51ff18"),
    draw(187, 22, 143, 28, "#071428").id("nook-neon-sign"));
  for (const [x, y, w, h] of [[188, 20, 141, 2], [188, 50, 141, 2],
    [185, 23, 2, 26], [331, 23, 2, 26], [187, 22, 2, 2], [329, 22, 2, 2],
    [187, 48, 2, 2], [329, 48, 2, 2]]) out.push(draw(x, y, w, h, "#e393ff"));
  out.push(draw(190, 23, 137, 1, "#954ab9"), draw(190, 48, 137, 1, "#633382"),
    draw(197, 27, 16, 17, "#75d9ed").id("nook-train-icon"),
    draw(199, 29, 12, 12, "#09273b"), draw(200, 31, 10, 1, "#a2ecf1"),
    draw(200, 33, 4, 5, "#75d9ed"), draw(206, 33, 4, 5, "#75d9ed"),
    draw(199, 41, 3, 2, "#b4f4f3"), draw(208, 41, 3, 2, "#b4f4f3"),
    draw(196, 45, 18, 1, "#75d9ed"), draw(197, 44, 2, 4, "#75d9ed"), draw(211, 44, 2, 4, "#75d9ed"));
  for (const [index, letter] of [..."PIXEL HQ"].entries()) {
    for (const [y, row] of LETTERS[letter].entries()) {
      for (let x = 0; x < row.length;) {
        if (row[x] === "0") { x++; continue; }
        let end = x + 1;
        while (end < row.length && row[end] === "1") end++;
        out.push(draw(222 + index * 13 + x * 2, 28 + y * 2, (end - x) * 2, 2, "#edf36b"));
        x = end;
      }
    }
  }
}

function nookPortrait(draw, out) {
  out.push(draw(94, 27, 46, 47, "#050d1c").id("nook-fox-portrait"),
    draw(95, 28, 44, 45, "#694272"), draw(98, 31, 38, 39, "#302348"),
    draw(100, 33, 34, 35, "#49406b"), draw(98, 31, 38, 1, "#a0699b"),
    draw(100, 68, 34, 2, "#1a1936"),
    draw(106, 38, 5, 12, "#eb9a24"), draw(124, 38, 5, 12, "#eb9a24"),
    draw(108, 41, 2, 5, "#6c3e38"), draw(125, 41, 2, 5, "#6c3e38"),
    draw(108, 45, 19, 16, "#e6a632"), draw(111, 46, 13, 5, "#ffc94a"),
    draw(106, 53, 23, 5, "#df8e25"), draw(109, 57, 18, 5, "#ffe4a0"),
    draw(114, 56, 7, 4, "#fff1c1"), draw(116, 55, 3, 2, "#272b38"),
    draw(111, 51, 2, 3, "#1b2637"), draw(122, 51, 2, 3, "#1b2637"),
    draw(109, 62, 17, 5, "#e8aa3c"), draw(115, 61, 5, 6, "#ffe7ac"),
    draw(108, 64, 3, 4, "#ffe7ac"), draw(124, 64, 3, 4, "#ffe7ac"));
}

function nookCharacter(draw, out) {
  // Chair rim and warm sleeve edge make the seated silhouette read at a glance.
  out.push(draw(87, 112, 50, 32, "#0b132d"), draw(88, 110, 43, 3, "#b67d37"),
    draw(85, 115, 4, 28, "#8b583b"), draw(90, 115, 10, 27, "#252344"),
    draw(100, 114, 48, 30, "#251c4c").id("nook-character"),
    draw(103, 116, 40, 25, "#3d2866"), draw(99, 120, 11, 23, "#563778"),
    draw(97, 125, 4, 16, "#d67b46"), draw(101, 125, 3, 15, "#a6565c"),
    draw(141, 121, 10, 22, "#493174"), draw(145, 123, 4, 17, "#755099"),
    draw(111, 109, 17, 10, "#d17d48"), draw(115, 110, 12, 8, "#ffb66e"),
    draw(108, 117, 6, 6, "#1b173c"), draw(114, 121, 16, 3, "#1b173c"),
    draw(128, 116, 5, 7, "#5a3b80"),
    draw(109, 80, 32, 31, "#db8d54").id("nook-character-face"),
    draw(112, 81, 28, 27, "#ffc487"), draw(115, 84, 23, 23, "#ffd399"),
    draw(114, 108, 21, 5, "#ffbe7b"), draw(119, 111, 12, 3, "#d58850"),
    draw(115, 90, 7, 2, "#231c27"), draw(130, 90, 7, 2, "#231c27"),
    draw(118, 93, 2, 7, "#101827"), draw(133, 93, 2, 7, "#101827"),
    draw(127, 100, 2, 2, "#eea46c"), draw(123, 105, 7, 2, "#d9754b"),
    draw(121, 103, 2, 2, "#d9754b"),
    // Black hair is stepped at the crown and fringe, not a rectangular cap.
    draw(104, 77, 38, 10, "#0a1022"), draw(108, 71, 31, 8, "#17152f"),
    draw(114, 67, 23, 7, "#282044"), draw(121, 65, 17, 4, "#392852"),
    draw(103, 74, 7, 6, "#0a1022"), draw(100, 71, 5, 5, "#19162f"),
    draw(136, 69, 8, 7, "#101228"), draw(141, 75, 6, 7, "#17152f"),
    draw(138, 82, 5, 9, "#0a1022"), draw(110, 83, 7, 6, "#0a1022"),
    draw(122, 83, 5, 5, "#0a1022"), draw(132, 81, 5, 6, "#0a1022"),
    draw(110, 75, 15, 3, "#332650"), draw(127, 73, 11, 2, "#3e2d5d"),
    // Purple earcups, padded headband, and a restrained warm lamp-side rim.
    draw(101, 78, 4, 15, "#9b69cf"), draw(105, 73, 5, 5, "#a376dd"),
    draw(110, 69, 10, 4, "#a376dd"), draw(120, 67, 17, 3, "#b28be5"),
    draw(97, 90, 13, 18, "#171331").id("nook-headphones"),
    draw(98, 89, 10, 18, "#7952ac"), draw(100, 91, 6, 13, "#b28be5"),
    draw(101, 94, 3, 8, "#4c347b"), draw(98, 94, 2, 9, "#edb65c"),
    draw(142, 88, 4, 16, "#6b4697"),
    // Hoodie emblem and forearms are deliberately larger than decorative seams.
    draw(118, 126, 13, 10, "#a47ad1"), draw(120, 128, 9, 5, "#31234f"),
    draw(120, 131, 2, 2, "#d0a9ee"), draw(127, 131, 2, 2, "#d0a9ee"),
    draw(117, 135, 3, 2, "#a47ad1"), draw(130, 135, 3, 2, "#a47ad1"),
    draw(109, 136, 45, 9, "#e9a060"), draw(112, 135, 38, 7, "#ffc382"),
    draw(144, 134, 9, 8, "#f3b375"), draw(148, 137, 2, 5, "#d68a55"));
  // A filled, sloping laptop lid with lilac top and warm left edge.
  out.push(draw(165, 103, 66, 3, "#b18cde").id("nook-laptop"),
    draw(163, 106, 68, 8, "#30265d"), draw(161, 114, 68, 8, "#30265d"),
    draw(159, 122, 68, 8, "#30265d"), draw(157, 130, 68, 11, "#30265d"),
    draw(163, 107, 2, 7, "#e3b66a"), draw(161, 114, 2, 8, "#e3b66a"),
    draw(159, 122, 2, 8, "#e3b66a"), draw(157, 130, 2, 11, "#e3b66a"),
    draw(229, 106, 2, 8, "#75549d"), draw(227, 114, 2, 8, "#75549d"),
    draw(225, 122, 2, 8, "#75549d"), draw(223, 130, 2, 11, "#75549d"),
    draw(145, 141, 80, 4, "#10152f"), draw(146, 141, 77, 1, "#5a4381"),
    draw(188, 117, 15, 12, "#a67dd9"), draw(190, 119, 11, 6, "#34265e"),
    draw(190, 124, 2, 2, "#d1afef"), draw(199, 124, 2, 2, "#d1afef"),
    draw(186, 129, 4, 2, "#a67dd9"), draw(201, 129, 4, 2, "#a67dd9"),
    draw(166, 107, 56, 32, "#b2b8ff0d").id("nook-laptop-glow")
      .loop("opacity", { from: 0.25, to: 0.7, period: 6300, easing: "ease-in-out" }));
}

function nookIvy(draw, out) {
  out.push(draw(1, 5, 72, 2, "#315b26").id("nook-ivy"), draw(14, 5, 2, 49, "#315b26"),
    draw(22, 29, 2, 49, "#315b26"), draw(5, 8, 2, 32, "#315b26"));
  for (const [index, [x, y]] of [[8, 4], [25, 4], [43, 5], [58, 4], [77, 3],
    [4, 19], [16, 17], [33, 16], [49, 15], [68, 12],
    [11, 30], [23, 28], [1, 37], [17, 42], [25, 48], [19, 60], [23, 70]].entries()) {
    out.push(draw(x, y + 1, 7, 4, index % 3 ? "#2d922b" : "#57b32a"),
      draw(x + 1, y + 4, 4, 4, "#237326"), draw(x + 2, y, 3, 2, "#88c832"));
  }
}

export function deskNook(width, height) {
  // Fit, never stretch. Wider sidebars add breathing room, not longer furniture.
  const scale = Math.min(width / 365, height / 180, 300 / 365);
  const left = Math.round((width - 365 * scale) / 2), top = Math.round(height - 180 * scale);
  const rect = (x, y, w, h, color, originX, originY) => r(originX + Math.round(x * scale), originY + Math.round(y * scale),
    Math.max(1, Math.round((x + w) * scale) - Math.round(x * scale)),
    Math.max(1, Math.round((y + h) * scale) - Math.round(y * scale)), color);
  const draw = (...args) => rect(...args, left, top);
  const pixel = (...args) => rect(...args, 0, 0);
  const floor = height - Math.round(16 * scale);
  const out = [workspaceArchitecture(width, height),
    r(0, 0, width, 8, "#111d35"), r(0, 1, width, 1, "#49416b"),
    r(0, 5, width, 2, "#304166"), r(0, 8, width, 2, "#020d1c"),
    r(0, floor, width, height - floor, "#101e32").id("nook-floor"),
    r(0, floor, width, 1, "#314260"), r(0, floor + 8, width, 2, "#071526")];
  for (let x = 40; x < 365; x += 61) out.push(draw(x, 165, 1, 8, "#071526"));
  // Purple floor strips bookend the desk, with just two wide glow bands.
  for (const [x, w] of [[0, 24], [266, 51]]) {
    out.push(draw(x, 157, w, 7, "#b64dff16"), draw(x, 161, w, 2, "#a845e0"),
      draw(x, 161, w, 1, "#e598ff"));
  }
  nookIvy(pixel, out);
  nookPortrait((x, y, w, h, color) => draw(x - 27, y - 5, w, h, color), out);
  nookSign(draw, out);
  const lampDraw = (x, y, w, h, color) => draw(x + 32, y, w, h, color);
  // Lamp light is a small, steady stepped cone, not a per-pixel animation.
  for (const [band, alpha] of ["30", "2a", "24", "20", "1a", "14"].entries()) {
    out.push(lampDraw(48 - band * 2, 91 + band * 9, 22 + band * 7, 9, "#ffc244" + alpha));
  }
  // Articulated desk lamp: warm arm, purple shade, rounded stepped bulb.
  out.push(lampDraw(16, 140, 30, 5, "#171b37").id("nook-lamp"),
    lampDraw(16, 138, 25, 3, "#5c3e66"), lampDraw(17, 138, 18, 2, "#e6a43c"),
    lampDraw(16, 96, 3, 42, "#6c4139"), lampDraw(17, 98, 1, 39, "#c4853e"),
    lampDraw(13, 93, 9, 8, "#3c2b61"), lampDraw(15, 95, 5, 4, "#161b38"));
  for (let step = 0; step < 7; step++) {
    out.push(lampDraw(19 + step * 4, 93 - step * 4, 6, 5, "#3a2c58"),
      lampDraw(20 + step * 4, 95 - step * 4, 5, 2, "#ca8142"));
  }
  out.push(lampDraw(46, 64, 8, 8, "#31254e"), lampDraw(51, 66, 9, 5, "#604084"),
    lampDraw(50, 70, 18, 6, "#4f3677"), lampDraw(48, 76, 24, 7, "#65438d"),
    lampDraw(47, 83, 29, 4, "#795394"), lampDraw(49, 87, 27, 3, "#f2bc43"),
    lampDraw(54, 89, 16, 3, "#ffdc65"), lampDraw(58, 89, 9, 4, "#fff0a1"));
  // Keep one shallow background shelf above the larger foreground plant.
  out.push(draw(286, 76, 79, 4, "#8d492d").id("nook-shelves"), draw(286, 76, 79, 1, "#db9250"),
    draw(294, 67, 37, 9, "#553369").id("nook-books"), draw(294, 67, 34, 2, "#a04880"),
    draw(296, 70, 24, 4, "#ffe4a3"), draw(321, 69, 8, 6, "#6c4384"),
    draw(297, 57, 34, 8, "#68427c"), draw(296, 57, 32, 2, "#b35687"),
    draw(299, 60, 22, 4, "#ffe4a3"), draw(321, 59, 7, 5, "#8c4d87"),
    draw(339, 62, 6, 13, "#a94359"));
  nookCharacter(draw, out);
  out.push(draw(70, 126, 18, 18, "#a18bb7").id("nook-mug"), draw(70, 125, 18, 2, "#fff0bc"),
    draw(71, 128, 12, 15, "#ede8d5"), draw(65, 129, 5, 12, "#e8d99d"),
    draw(67, 131, 3, 8, "#19223a"), draw(75, 132, 8, 7, "#7951ae"),
    draw(77, 134, 4, 2, "#e0c8f4"), draw(74, 139, 3, 2, "#7951ae"),
    draw(81, 139, 3, 2, "#7951ae"));
  const steam = [pixel(2, 0, 2, 4, "#ead8b488"), pixel(0, 4, 3, 3, "#ead8b488"),
    pixel(2, 7, 2, 4, "#ead8b488")];
  out.push(div().absolute().left(left + Math.round(76 * scale)).top(top + Math.round(111 * scale))
    .w(Math.round(5 * scale)).h(Math.round(11 * scale)).children(steam).id("nook-steam")
      .loop("opacity", { from: 0.15, to: 0.65, period: 5200, easing: "ease-in-out" }),
    draw(239, 120, 22, 24, "#bd6023").id("nook-plant"), draw(240, 123, 17, 18, "#ed8d22"),
    draw(242, 125, 5, 13, "#ffb42d"), draw(255, 125, 4, 18, "#a74b25"),
    draw(236, 118, 28, 7, "#ed8a24"), draw(238, 118, 23, 2, "#ffbc38"),
    draw(248, 88, 2, 31, "#2c6b32"), draw(251, 90, 2, 29, "#418a35"));
  // Four broad, stepped fronds give the plant a silhouette rather than tiny veins.
  for (const [x, y, direction] of [[298, 92, -1], [302, 98, 1], [296, 107, -1], [301, 86, 1]]) {
    for (let step = 0; step < 4; step++) {
      const left = x - 50 + direction * step * 5;
      out.push(draw(left, y - step * 3, step === 3 ? 7 : 13, 7, step < 2 ? "#398f30" : "#56a82c"),
        draw(left + 1, y - step * 3, 6, 2, "#84bd30"));
    }
  }
  // Warm arcade cube replaces the tiny radio from the first reference.
  out.push(draw(282, 115, 31, 29, "#ae752c").id("nook-arcade-light"),
    draw(283, 116, 29, 25, "#f3b73c"), draw(285, 118, 25, 21, "#ffe075"),
    draw(285, 118, 2, 20, "#fff0a0"), draw(283, 141, 29, 3, "#694277"),
    draw(282, 115, 31, 1, "#ffd76d"));
  for (const [row, pixels] of ["10001", "01110", "11111", "10101", "10001"].entries()) {
    for (let column = 0; column < pixels.length; column++) {
      if (pixels[column] === "1") out.push(draw(292 + column * 2, 122 + row * 2, 2, 2, "#965034"));
    }
  }
  // A slim wood top on two legs, not a full-width counter.
  out.push(draw(48, 145, 268, 6, "#6b3544").id("nook-desk"), draw(48, 145, 268, 2, "#f6b53d"),
    draw(48, 147, 268, 1, "#b97536"), draw(48, 151, 268, 2, "#080e23"),
    draw(53, 153, 6, 19, "#694051"), draw(53, 153, 2, 19, "#946249"),
    draw(305, 153, 6, 19, "#694051"), draw(305, 153, 2, 19, "#946249"),
    draw(60, 165, 242, 2, "#4b2b6444"));
  return div().id("pixel-hq-desk-nook").relative().w(width).h(height).flex_none().overflow_hidden().children(out);
}
