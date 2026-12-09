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

  render(geometry, cx) {
    const width = Math.min(104, geometry.rackW);
    const clockFirst = STYLES[this.index] === "clock";
    const height = clockFirst ? 60 : 64;
    const panorama = geometry.wins[0];
    const stripeTop = Math.max(0, panorama.y - 7) + 4;
    const top = clockFirst ? stripeTop + 4 : Math.round((geometry.rackTop - height) / 2);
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
      const compact = width < 85;
      const iconSize = compact ? (width < 70 ? 18 : 24) : (width < 95 ? 26 : 34);
      const currentGap = compact ? 2 : 4;
      const currentSize = Math.min(compact ? 12 : 21,
        Math.floor((width - 14 - iconSize - currentGap) / (temperature.length * 0.6)));
      const screenRange = range.replace(/:/g, "").replace("  ", compact ? " " : " · ");
      return widget.rounded(3).py(1).px(5).gap(0)
        .font_family("JetBrains Mono").bg("#080b22").border(2).border_color("#232a5c")
        .child(div().id("office-weather-top-accent-gold").absolute().left(-2).right(-2).top(-6).h(2)
          .bg("#ecc48d").loop("opacity", { from: 0.2, to: 1, period: 2600, easing: "ease-in-out" }))
        .child(div().id("office-weather-top-accent-mint").absolute().left(-2).right(-2).top(-6).h(2)
          .bg("#7fdbca").loop("opacity", { from: 1, to: 0.2, period: 2600, easing: "ease-in-out" }))
        .child(div().id("office-weather-current").relative().left(-3).h(34).w_full().flex_none().flex().items_center().justify_center().gap(currentGap)
          .child(div().id("office-weather-icon-slot").relative().w(iconSize).h(iconSize).flex_none()
            .child(image(`mods/night-owl-agents/weather/${this.data?.icon ?? "not-available"}.svg`)
              .id("office-weather-icon").absolute().left(-2).top(-6).size(iconSize + 4)))
          .child(div().id("office-weather-temperature").font_family("Menlo").font_bold().text_size(currentSize)
            .text_color("#f5f1dd").child(temperature)))
        .child(div().id("office-weather-summary").relative().top(-3).h(11).w_full().flex_none().flex().items_center().justify_center().gap(3)
          .text_size(compact ? 7 : 9).line_height("11px").text_color("#b8bfd9")
          .child(div().id("office-weather-city").flex_none().text_color("#e5e9f5").child("CUENCA"))
          .child(div().flex_none().text_size(7).text_color("#627b9b").child("·"))
          .child(div().id("office-weather-condition").min_w(0).truncate().text_color("#e5e9f5")
            .child(this.data?.label ?? (this.failed ? "Unavailable" : "Loading…"))))
        .child(div().id("office-weather-range").relative().top(-2).h(9).w_full().flex_none().flex().items_center().justify_center()
          .text_size(compact ? 7 : 8).line_height("9px").text_color("#82aaff").child(screenRange));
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
