// Herdr sandboxes imports per mod. Mirror of the Spaces/brand wall renderer;
// scenery tests enforce identical geometry and colors across all copies.
import { div } from "gpui-kit";

const P = { recess: "#06101f", edge: "#274a84" };
const r = (x, y, w, h, color) => div().absolute().left(x).top(y).w(w).h(h).bg(color);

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
