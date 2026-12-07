// Native decorative architecture: no app data, event handlers or redraw timers.
import { div, View } from "gpui-kit";

const P = {
  recess: "#06101f", edge: "#274a84", gold: "#ffcf53",
};
const r = (x, y, w, h, color) => div().absolute().left(x).top(y).w(w).h(h).bg(color);

export function sceneryLayout(width, height, collapsed = false) {
  const nookHeight = collapsed || height < 300 ? 0
    : Math.round(Math.min(190, width * 0.46, height * 0.30));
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
  const out = [r(0, 0, width, height, "#011627")];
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
  out.push(draw(178, 14, 161, 44, "#c953ff12"),
    draw(181, 17, 155, 38, "#b343ff20"), draw(184, 20, 149, 32, "#bc51ff30"),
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
    // Rounded purple cap and a flat black brim, as in the compact reference.
    draw(104, 77, 38, 10, "#111225"), draw(108, 71, 30, 8, "#38264e"),
    draw(113, 67, 21, 5, "#60417b"), draw(117, 65, 12, 3, "#8a61a9"),
    draw(112, 70, 10, 7, "#745198"), draw(125, 71, 12, 6, "#4c335f"),
    draw(115, 79, 38, 5, "#0a1022"), draw(118, 78, 30, 1, "#30243f"),
    draw(138, 84, 5, 7, "#0a1022"), draw(110, 84, 6, 5, "#0a1022"),
    // Purple earcups, padded headband, and a restrained warm lamp-side rim.
    draw(101, 78, 4, 15, "#9b69cf"), draw(105, 73, 5, 5, "#a376dd"),
    draw(110, 69, 10, 4, "#a376dd"), draw(120, 67, 17, 3, "#b28be5"),
    draw(97, 90, 13, 18, "#171331").id("nook-headphones"),
    draw(98, 89, 10, 18, "#7952ac"), draw(100, 91, 6, 13, "#b28be5"),
    draw(101, 94, 3, 8, "#4c347b"), draw(98, 94, 2, 9, "#edb65c"),
    draw(142, 88, 4, 16, "#6b4697"),
    // Plain zip hoodie rather than the larger badge from the close-up.
    draw(123, 125, 2, 10, "#231b40"), draw(124, 125, 1, 8, "#9a78b8"),
    draw(116, 124, 1, 5, "#a685c2"), draw(131, 124, 1, 5, "#a685c2"),
    draw(109, 136, 45, 9, "#e9a060"), draw(112, 135, 38, 7, "#ffc382"),
    draw(144, 134, 9, 8, "#f3b375"), draw(148, 137, 2, 5, "#d68a55"));
}

function nookLaptop(draw, out) {
  // A filled, sloping laptop lid with lilac top and warm left edge.
  out.push(draw(165, 103, 66, 3, "#b18cde").id("nook-laptop"),
    draw(163, 106, 68, 8, "#30265d"), draw(161, 114, 68, 8, "#30265d"),
    draw(159, 122, 68, 8, "#30265d"), draw(157, 130, 68, 11, "#30265d"),
    draw(163, 107, 2, 7, "#e3b66a"), draw(161, 114, 2, 8, "#e3b66a"),
    draw(159, 122, 2, 8, "#e3b66a"), draw(157, 130, 2, 11, "#e3b66a"),
    draw(229, 106, 2, 8, "#75549d"), draw(227, 114, 2, 8, "#75549d"),
    draw(225, 122, 2, 8, "#75549d"), draw(223, 130, 2, 11, "#75549d"),
    draw(145, 141, 80, 4, "#10152f"), draw(146, 141, 77, 1, "#5a4381"),
    draw(190, 122, 13, 1, "#d8ba75"), draw(191, 119, 1, 4, "#d8ba75"),
    draw(202, 119, 1, 4, "#d8ba75"), draw(189, 123, 2, 2, "#d8ba75"),
    draw(202, 123, 2, 2, "#d8ba75"),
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
      draw(x + 1, y + 4, 4, 4, "#237326"));
  }
}

export function deskNook(width, height) {
  // Fit, never stretch. Wider sidebars add breathing room, not longer furniture.
  const scale = Math.min(width / 365, height / 132, 1);
  const left = Math.round((width - 365 * scale) / 2), top = Math.round(height - 132 * scale);
  const rect = (x, y, w, h, color, originX, originY) => r(originX + Math.round(x * scale), originY + Math.round(y * scale),
    Math.max(1, Math.round((x + w) * scale) - Math.round(x * scale)),
    Math.max(1, Math.round((y + h) * scale) - Math.round(y * scale)), color);
  const draw = (...args) => rect(...args, left, top);
  const pixel = (...args) => rect(...args, 0, 0);
  // Correct the foreground's squat proportions, not the room's dimensions.
  const workstationHeightScale = 1.2;
  const workstationDraw = (x, y, w, h, color) =>
    draw(x, 132 + (y - 132) * workstationHeightScale, w, h * workstationHeightScale, color);
  const floor = height - Math.max(1, Math.round(8 * scale));
  const plinth = height - Math.max(1, Math.round(16 * scale));
  const out = [workspaceArchitecture(width, height),
    r(0, 0, width, 3, "#111d35"), r(0, 1, width, 1, "#49416b"),
    r(0, 3, width, 1, "#304166"), r(0, 4, width, 2, "#020d1c"),
    // Raised masonry behind the desk conceals the seated lower body.
    r(0, plinth, width, height - plinth, "#0c1730").id("nook-masonry-plinth"),
    r(0, plinth, width, 2, "#24304d"), r(0, plinth + 2, width, 1, "#49375d"),
    r(0, floor, width, height - floor, "#101e32").id("nook-floor"),
    r(0, floor, width, 1, "#314260"), r(0, height - 2, width, 2, "#071526"),
    draw(50, 122, 235, 3, "#a34ee22b"), draw(70, 122, 200, 1, "#9a62bf55"),
    draw(80, 26, 45, 32, "#49346a16"), draw(138, 20, 150, 34, "#7b358d0d")];
  for (let x = 40; x < 365; x += 61) out.push(draw(x, 125, 1, 5, "#071526"));
  nookIvy((x, y, w, h, color) => pixel(x * 0.7, y * 0.7, w * 0.7, h * 0.7, color), out);
  nookPortrait((x, y, w, h, color) => draw(67 + (x - 94) * 0.6, 13 + (y - 27) * 0.6, w * 0.6, h * 0.6, color), out);
  nookSign((x, y, w, h, color) => draw(160 + (x - 185) * 0.75, 19 + (y - 20) * 0.75, w * 0.75, h * 0.75, color), out);
  const lampDraw = (x, y, w, h, color) => workstationDraw(65 + (x - 16) * 0.7, 109 + (y - 140) * 0.7, w * 0.7, h * 0.7, color);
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
  // Upright books and a little plant sit together on the reference's shelf.
  out.push(draw(279, 55, 66, 4, "#785140").id("nook-shelves"), draw(279, 55, 66, 1, "#d49c61"),
    draw(287, 42, 5, 12, "#595076").id("nook-books"), draw(293, 36, 6, 18, "#77608b"),
    draw(300, 33, 7, 21, "#5e426f"), draw(308, 38, 5, 16, "#536680"),
    draw(301, 37, 2, 7, "#c8995a"), draw(295, 39, 1, 10, "#9c86ae"),
    draw(327, 46, 10, 8, "#b57b47"), draw(326, 44, 12, 3, "#d0a163"),
    draw(329, 36, 3, 8, "#468636"), draw(332, 34, 2, 10, "#64a13d"),
    draw(334, 37, 3, 7, "#3c792f"), draw(326, 38, 3, 5, "#69a441"));
  nookCharacter((x, y, w, h, color) => workstationDraw(143 + (x - 109) * 0.7, 69 + (y - 80) * 0.7, w * 0.7, h * 0.7, color), out);
  nookLaptop((x, y, w, h, color) => workstationDraw(174 + (x - 165) * 0.72, 85 + (y - 103) * 0.72, w * 0.72, h * 0.72, color), out);
  out.push(workstationDraw(99, 101, 13, 12, "#a18bb7").id("nook-mug"), workstationDraw(99, 100, 13, 2, "#fff0bc"),
    workstationDraw(100, 103, 9, 9, "#ede8d5"), workstationDraw(95, 103, 4, 8, "#e8d99d"),
    workstationDraw(97, 105, 2, 4, "#19223a"), workstationDraw(102, 104, 6, 5, "#7951ae"),
    workstationDraw(104, 105, 2, 2, "#e0c8f4"), workstationDraw(101, 109, 2, 1, "#7951ae"),
    workstationDraw(107, 109, 2, 1, "#7951ae"));
  const steamPixel = (x, y, w, h, color) => pixel(x, y * workstationHeightScale, w, h * workstationHeightScale, color);
  const steam = [steamPixel(2, 0, 2, 4, "#ead8b488"), steamPixel(0, 4, 3, 3, "#ead8b488"),
    steamPixel(2, 7, 2, 4, "#ead8b488")];
  out.push(div().absolute().left(left + Math.round(103 * scale))
    .top(top + Math.round((132 + (88 - 132) * workstationHeightScale) * scale))
    .w(Math.round(5 * scale)).h(Math.round(11 * workstationHeightScale * scale)).children(steam).id("nook-steam")
      .loop("opacity", { from: 0.15, to: 0.65, period: 5200, easing: "ease-in-out" }),
    workstationDraw(234, 102, 17, 11, "#9a7e50").id("nook-plant"), workstationDraw(235, 103, 13, 9, "#c2a571"),
    workstationDraw(236, 104, 3, 7, "#debf84"), workstationDraw(248, 104, 2, 9, "#826e4b"),
    workstationDraw(232, 100, 21, 3, "#cbb07e"), workstationDraw(233, 100, 19, 1, "#f0d299"),
    workstationDraw(241, 79, 2, 21, "#2c6b32"), workstationDraw(243, 83, 1, 17, "#418a35"));
  // Four broad, stepped fronds give the plant a silhouette rather than tiny veins.
  for (const [x, y, direction] of [[239, 83, -1], [244, 84, 1], [240, 93, -1], [242, 76, 1]]) {
    for (let step = 0; step < 4; step++) {
      const leafX = x + direction * step * 6;
      out.push(workstationDraw(leafX, y - step * 2, step === 3 ? 6 : 11, 5, step < 1 ? "#398f30" : "#56a82c"),
        workstationDraw(leafX + 1, y - step * 2, 5, 1, "#84bd30"));
    }
  }
  // Wooden apron, black underframe and black legs are separate depth layers.
  out.push(workstationDraw(57, 116, 218, 5, "#02081788"),
    workstationDraw(58, 113, 216, 6, "#65474a").id("nook-desk"), workstationDraw(58, 113, 216, 1, "#b78b70"),
    workstationDraw(59, 114, 214, 3, "#8c6253"), workstationDraw(59, 117, 214, 1, "#76505a"),
    workstationDraw(58, 119, 216, 6, "#030b16").id("nook-desk-underframe"),
    workstationDraw(75, 125, 6, 6, "#050d18").id("nook-desk-leg-back-left"),
    workstationDraw(249, 125, 6, 6, "#050d18").id("nook-desk-leg-back-right"),
    workstationDraw(63, 125, 7, 7, "#040b15").id("nook-desk-leg-left"),
    workstationDraw(63, 125, 1, 7, "#242436"),
    workstationDraw(261, 125, 7, 7, "#040b15").id("nook-desk-leg-right"),
    workstationDraw(261, 125, 1, 7, "#242436"));
  return div().id("pixel-hq-desk-nook").relative().w(width).h(height).flex_none().overflow_hidden().children(out);
}
