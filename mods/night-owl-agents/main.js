import { View, div } from "gpui-kit";
import { checking, layout, settings, theme, window } from "herdr";
import { Office } from "./office.js";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const match = find(child, id);
    if (match) return match;
  }
}

export default class NightOwlAgents extends View {
  init(_props, cx) {
    this.office = new Office();
    if (!checking()) cx.timer.every(30000, cx => {
      if (window()?.visible) cx.notify();
    });
  }

  render(cx) {
    const t = theme();
    const narrow = (find(layout(), "sidebar")?.size?.px ?? 300) < 160;
    if (narrow) return div().size_full().bg(t.background);
    const size = this.size ?? { width: 365, height: 190 };
    return div().id("night-owl-office").size_full().relative().overflow_hidden().bg(t.background)
        .on_size_change((value, cx) => {
          const zoom = Number(settings()?.zoom) || 1;
          const next = { width: value.width / zoom, height: value.height / zoom };
          if (!this.size || Math.abs(next.width - size.width) > 2 || Math.abs(next.height - size.height) > 2) {
            this.size = next;
            cx.notify();
          }
         })
         // The unchanged illustration uses the top 30% of its original canvas.
         .child(this.office.render(size.width, size.height / 0.3));
  }
}
