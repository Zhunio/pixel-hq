// Herdr sandboxes imports per mod. Mirror of the Spaces/brand wall renderer;
// scenery tests enforce identical geometry and colors across all copies.
import { div } from "gpui-kit";

const r = (x, y, w, h, color) => div().absolute().left(x).top(y).w(w).h(h).bg(color);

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
  return div().id("workspace-architecture").absolute().left(0).top(0).w(width).h(height)
    .overflow_hidden().children(out);
}
