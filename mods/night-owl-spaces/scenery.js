// Native decorative architecture: no app data, event handlers or redraw timers.
import { div, View } from "gpui-kit";

const r = (x, y, w, h, color) => div().absolute().left(x).top(y).w(w).h(h).bg(color);

export function sceneryLayout(width, height) {
  // The removed living artwork no longer reserves a fixed section below Spaces.
  return { width, height, nookHeight: 0, workspaceHeight: height };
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
  return div().id("workspace-architecture").absolute().left(0).top(0).w(width).h(height)
    .overflow_hidden().children(out);
}

export function deskNook(width, height) {
  // Keep the lower wall, trim and floor without the foreground decorations.
  const scale = Math.min(width / 365, height / 132, 1);
  const floor = height - Math.max(1, Math.round(8 * scale));
  const plinth = height - Math.max(1, Math.round(16 * scale));
  const out = [workspaceArchitecture(width, height),
    r(0, 0, width, 3, "#111d35"), r(0, 1, width, 1, "#49416b"),
    r(0, 3, width, 1, "#304166"), r(0, 4, width, 2, "#020d1c"),
    r(0, plinth, width, height - plinth, "#0c1730").id("nook-masonry-plinth"),
    r(0, plinth, width, 2, "#24304d"), r(0, plinth + 2, width, 1, "#49375d"),
    r(0, floor, width, height - floor, "#101e32").id("nook-floor"),
    r(0, floor, width, 1, "#314260"), r(0, height - 2, width, 2, "#071526")];
  return div().id("pixel-hq-desk-nook").relative().w(width).h(height).flex_none().overflow_hidden().children(out);
}
