import { View, div } from "gpui-kit";
import { checking, layout, props, settings, theme, window } from "herdr";
import { Office } from "./office.js";
import { OFFICE_FLOOR_DEPTH } from "./scene.js";
import { currentWeather, weatherLocation } from "./weather.js";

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
    this.location = weatherLocation(props()?.weatherLocation);
    this.weatherUnit = props()?.weatherUnit === "fahrenheit" ? "fahrenheit" : "celsius";
    if (!checking()) {
      this.refreshWeather(cx);
      cx.timer.every(30000, cx => {
        if (window()?.visible) {
          this.refreshWeather(cx);
          cx.notify();
        }
      });
    }
  }

  refreshWeather(cx) {
    if (this.weatherPending || Date.now() < (this.weatherRefreshAt ?? 0)) {
      return;
    }
    this.weatherPending = true;
    this.weatherRefreshAt = Date.now() + 15 * 60000;
    cx.spawn(async cx => {
      try {
        this.weather = await currentWeather(this.location, this.weatherUnit);
        this.weatherError = false;
      } catch {
        this.weatherError = true;
        this.weatherRefreshAt = Date.now() + 5 * 60000;
      } finally {
        this.weatherPending = false;
        cx.notify();
      }
    });
  }

  render(cx) {
    const t = theme();
    const narrow = (find(layout(), "sidebar")?.size?.px ?? 300) < 160;
    if (narrow) return div().size_full().bg(t.background);
    const size = this.size ?? { width: 460, height: 230 + OFFICE_FLOOR_DEPTH };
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
           .child(this.office.render(size.width, Math.max(1, size.height - OFFICE_FLOOR_DEPTH) / 0.3, {
             location: this.location, weather: this.weather, weatherError: this.weatherError,
           }));
  }
}
