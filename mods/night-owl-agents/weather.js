import { div, image } from "gpui-kit";

const STYLES = ["subtle", "filled", "neon", "outline", "glass", "highlight", "clock"];
const LABELS = ["B · Subtle Text Pill", "C · Filled Pill (Muted)", "L · Neon Glow (Accent)", "D · Outline Pill", "Glass Neon", "Highlight Badge", "Clock first"];
export const WEATHER_REFRESH_MS = 60 * 1000;
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast?latitude=-2.8953&longitude=-78.9963&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&temperature_unit=fahrenheit&timezone=America%2FGuayaquil";

function condition(code, isDay) {
  const period = isDay ? "day" : "night";
  if (code === 0 || code === 1) return { icon: `clear-${period}`, label: code === 0 ? "Clear" : "Mostly clear" };
  if (code === 2) return { icon: `partly-cloudy-${period}`, label: "Partly cloudy" };
  if (code === 3) return { icon: "overcast", label: "Overcast" };
  if ([45, 48].includes(code)) return { icon: "fog", label: "Fog" };
  if ([51, 53, 55].includes(code)) return { icon: "drizzle", label: "Drizzle" };
  if ([56, 57, 66, 67].includes(code)) return { icon: "sleet", label: "Freezing precipitation" };
  if ([61, 63, 65, 80, 81, 82].includes(code)) return { icon: "rain", label: "Rain" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: "snow", label: "Snow" };
  if ([95, 96, 99].includes(code)) return { icon: `thunderstorms-${period}`, label: "Thunderstorm" };
  throw new Error("Unknown weather condition");
}

function reading(current, fetchedAt, daily) {
  if (!current || typeof current.temperature_2m !== "number" || !Number.isFinite(current.temperature_2m)
    || ![0, 1].includes(current.is_day) || !Number.isFinite(fetchedAt)) {
    throw new Error("Invalid weather response");
  }
  const high = daily?.temperature_2m_max?.[0];
  const low = daily?.temperature_2m_min?.[0];
  const hasRange = typeof high === "number" && Number.isFinite(high)
    && typeof low === "number" && Number.isFinite(low) && low <= high
    && typeof daily?.time?.[0] === "string" && daily.time[0] === current.time?.slice(0, 10);
  return { current, fetchedAt, daily: hasRange ? daily : null, ...condition(current.weather_code, current.is_day) };
}

export class Weather {
  constructor() {
    let saved;
    try { saved = localStorage.getItem("weather-preview-style"); } catch {}
    this.index = STYLES.includes(saved) ? STYLES.indexOf(saved) : 6;
    try {
      const cached = JSON.parse(localStorage.getItem("weather-cuenca-f") || "null");
      if (cached && cached.fetchedAt <= Date.now() && Date.now() - cached.fetchedAt < 24 * 60 * 60 * 1000) {
        this.data = reading(cached.current, cached.fetchedAt, cached.daily);
      }
    } catch {}
  }

  async refresh() {
    if (this.pending || (this.data?.daily && Date.now() - this.data.fetchedAt < WEATHER_REFRESH_MS)) {
      return;
    }
    this.pending = true;
    try {
      const response = await fetch(WEATHER_URL);
      if (!response.ok) {
        throw new Error(`Weather HTTP ${response.status}`);
      }
      const payload = await response.json();
      this.data = reading(payload?.current, Date.now(), payload?.daily);
      this.failed = false;
      try {
        localStorage.setItem("weather-cuenca-f", JSON.stringify({ current: this.data.current, daily: this.data.daily, fetchedAt: this.data.fetchedAt }));
      } catch {}
    } catch {
      this.failed = true;
    } finally {
      this.pending = false;
    }
  }

  next() {
    this.index = (this.index + 1) % STYLES.length;
    try { localStorage.setItem("weather-preview-style", STYLES[this.index]); } catch {}
  }

  render(geometry, cx, now = new Date()) {
    const width = Math.min(104, geometry.rackW);
    const clockFirst = STYLES[this.index] === "clock";
    const height = 64;
    const top = Math.round((geometry.rackTop - (clockFirst ? 68 : height)) / 2);
    const panorama = geometry.wins[0];
    const wallLeft = panorama.x + panorama.w + 8;
    const left = clockFirst ? (wallLeft + geometry.W - width) / 2
      : geometry.rackX + (geometry.rackW - width) / 2;
    if (width < 64 || top + height + 6 > geometry.rackTop) {
      return div();
    }

    const style = STYLES[this.index];
    const label = LABELS[this.index];
    const temperature = this.data ? `${Math.round(this.data.current.temperature_2m)}°F` : "—°F";
    const temperatureSize = width < 85 ? 14 : temperature.length > 4 ? 18 : 20;
    const daily = this.data?.daily;
    const range = daily
      ? `H: ${Math.round(daily.temperature_2m_max[0])}°  L: ${Math.round(daily.temperature_2m_min[0])}°`
      : "H: —°  L: —°";
    const stale = this.data && (this.failed || Date.now() - this.data.fetchedAt >= WEATHER_REFRESH_MS);
    const status = this.data
      ? `${this.data.label}${stale ? " · last known weather (update unavailable or pending)" : ""}\nUpdated ${new Date(this.data.fetchedAt).toISOString()}`
      : this.failed ? "Weather unavailable; retrying every minute." : "Loading weather…";
    const widget = div().id("office-weather").absolute()
      .left(left).top(top).w(width).h(height)
      .rounded(14).py(8).flex().flex_col().items_center().justify_center()
      .cursor_pointer().accessibility_label(`Cuenca, Ecuador: ${temperature}. ${range} Fahrenheit. ${this.data?.label ?? "Weather unavailable"}. ${label}.`)
      .tooltip(`Cuenca, Ecuador · ${temperature}\n${range} (°F)${daily ? ` · ${daily.time[0]}` : " · daily forecast unavailable"}\n${status}\nWeather data: Open-Meteo (CC BY 4.0).\nIcons: Meteocons by Bas Milius (MIT).\n${label} (${this.index + 1}/${STYLES.length}) · click for next design.`)
      .on_click((_event, eventCx) => {
        this.next();
        (eventCx ?? cx)?.notify();
      });
    if (clockFirst) {
      const hours = now.getHours();
      const time = `${hours % 12 || 12}:${String(now.getMinutes()).padStart(2, "0")}`;
      const period = hours >= 12 ? "PM" : "AM";
      // Herdr's QuickJS runtime ignores locale-format options.
      const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][now.getDay()];
      const month = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][now.getMonth()];
      const date = `${weekday}, ${now.getDate()} ${month}`.toUpperCase();
      const compact = width < 85;
      const timeSize = compact ? 13 : 18;
      const currentSize = compact ? 12 : temperatureSize - 3;
      const iconSize = compact ? 24 : 30;
      return widget.rounded(7).py(3).px(5).gap(0).overflow_hidden()
        .font_family("JetBrains Mono").bg("#041a2d").border_1().border_color("#6654a9")
        .accessibility_label(`${time} ${period}, ${date}. Cuenca, Ecuador: ${temperature}. ${range} Fahrenheit. ${this.data?.label ?? "Weather unavailable"}.`)
        .child(div().id("office-clock-inner-border").absolute().left(2).right(2).top(2).bottom(2)
          .rounded(4).border_1().border_color("#47589b"))
        .child(div().absolute().left(6).right(6).top(1).h(1).bg("#8063c8"))
        .child(div().absolute().left(6).right(6).bottom(1).h(1).bg("#3f69ad"))
        .child(div().id("office-clock").h(24).w_full().flex_none().flex().items_center().justify_center().gap(4)
          .child(div().id("office-clock-time").font_bold().text_size(timeSize).text_color("#f5f1dd").child(time))
          .child(div().id("office-clock-period").flex_none().text_size(compact ? 8 : 10).text_color("#92b8ef").child(period)))
        .child(div().id("office-clock-divider").relative().h(6).w_full().flex_none()
          .child(div().absolute().left(0).right(12).top(3).h(1).bg("#65bde1"))
          .children([0, 1, 2].flatMap(stripe => [0, 1, 2, 3].map(step =>
            div().absolute().right(10 - stripe * 4 - step).top(5 - step).w(1).h(1).bg("#43c8ef")))))
        .child(div().id("office-weather-current").relative().left(-3).h(24).w_full().flex_none().flex().items_center().justify_center().gap(4)
          .child(image(`mods/night-owl-agents/weather/${this.data?.icon ?? "not-available"}.svg`)
            .id("office-weather-icon").size(iconSize).flex_none())
          .child(div().id("office-weather-temperature").font_bold().text_size(currentSize)
            .text_color("#f5f1dd").child(temperature)));
    }
    const pill = div().id("office-weather-pill").relative().w_full().h(24).flex_none()
      .rounded(18).flex().items_center().justify_center().gap(1);

    if (style === "subtle") {
      widget.bg("#071c2a").border_1().border_color("#365d7e");
    } else if (style === "filled") {
      widget.bg("#2c4e79");
    } else if (style === "outline") {
      widget.bg("#031521").border_1().border_color("#eef5fb");
    } else {
      const background = style === "glass" ? "glass-neon-soft" : style === "highlight" ? "highlight-badge" : "neon-pill";
      widget.child(image(`mods/night-owl-agents/weather/${background}.svg`)
        .absolute().left(-8).top(-8).w(width + 16).h(height + 16));
    }

    return widget
      .child(div().id("office-weather-city").h(12).flex_none().flex().items_center().gap(3).text_size(width < 85 ? 9 : 11)
        .line_height("12px").text_color("#b8c8dc")
        .child(image("mods/night-owl-agents/weather/location.svg").size(9).flex_none())
        .child("Cuenca"))
      .child(pill
        .child(image(`mods/night-owl-agents/weather/${this.data?.icon ?? "not-available"}.svg`).size(28).flex_none())
        .child(div().id("office-weather-temperature").text_size(temperatureSize).line_height("24px").font_bold()
          .text_color("#f2f6fc").child(temperature)))
      .child(div().id("office-weather-range").h(12).flex_none().flex().items_center()
        .text_size(width < 85 ? 8 : 10).line_height("12px").text_color("#c3cedd").child(range));
  }
}
