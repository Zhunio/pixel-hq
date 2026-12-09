import { View, div } from "gpui-kit";
import { checking, layout, settings, theme, window, nextCommand } from "herdr";
import { Office } from "./office.js";
import { WEATHER_REFRESH_MS } from "./weather.js";
import { OFFICE_FLOOR_DEPTH } from "./scene.js";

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
    if (!checking()) {
      const refreshWeather = cx => cx.spawn(async cx => {
        await this.office.weather.refresh();
        cx.notify();
      });
      refreshWeather(cx);
      cx.timer.every(WEATHER_REFRESH_MS, cx => {
        if (window()?.visible) refreshWeather(cx);
      });
    }
    if (!checking()) cx.spawn(async cx => {
      for (;;) {
        const command = await nextCommand();
        if (command === "weather-next") {
          this.office.weather.next();
          cx.notify();
        }
      }
    });
    if (!checking()) {
      let minute = Math.floor(Date.now() / 60000);
      cx.timer.every(1000, cx => {
        const currentMinute = Math.floor(Date.now() / 60000);
        if (window()?.visible && currentMinute !== minute) {
          minute = currentMinute;
          cx.notify();
        }
      });
    }
  }

  render(cx) {
    const t = theme();
    const narrow = (find(layout(), "sidebar")?.size?.px ?? 300) < 160;
    if (narrow) return div().size_full().bg(t.background);
    const size = this.size ?? { width: 365, height: 190 + OFFICE_FLOOR_DEPTH };
    return div().id("night-owl-office").size_full().relative().overflow_hidden().bg(t.background)
        .on_size_change((value, cx) => {
          const zoom = Number(settings()?.zoom) || 1;
          const next = { width: value.width / zoom, height: value.height / zoom };
          if (!this.size || Math.abs(next.width - size.width) > 2 || Math.abs(next.height - size.height) > 2) {
            this.size = next;
            cx.notify();
          }
         })
          // Reserve floor depth below the approved wall, never rescale the
          // workstation to make room for it.
          .child(this.office.render(size.width, Math.max(1, size.height - OFFICE_FLOOR_DEPTH) / 0.3, cx));
  }
}
