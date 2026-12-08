// A location input, not a hard-coded part of the artwork. A future location
// provider can supply the same shape without changing the weather API or UI.
export const CUENCA = Object.freeze({
  name: "Cuenca, Ecuador", latitude: -2.8953, longitude: -78.9963,
});

export function weatherLocation(value) {
  if (value && typeof value.name === "string" && value.name.trim() &&
      Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90 &&
      Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180) {
    return { name: value.name.trim(), latitude: value.latitude, longitude: value.longitude };
  }
  return CUENCA;
}

export function weatherCondition(code, isDay) {
  if (code === 0) return { label: "Clear sky", icon: isDay ? "☀️" : "🌙" };
  if (code === 1 || code === 2) return { label: "Partly cloudy", icon: isDay ? "🌤️" : "☁️" };
  if (code === 3) return { label: "Overcast", icon: "☁️" };
  if (code === 45 || code === 48) return { label: "Fog", icon: "🌫️" };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: "Drizzle", icon: "🌧️" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: "Rain", icon: "🌧️" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snow", icon: "🌨️" };
  if ([95, 96, 97, 99].includes(code)) return { label: "Thunderstorm", icon: "⛈️" };
  return { label: "Unknown", icon: "—" };
}

export async function currentWeather(location, unit) {
  const url = "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${location.latitude}&longitude=${location.longitude}` +
    "&current=temperature_2m,weather_code,is_day&timezone=auto" +
    `&temperature_unit=${unit === "fahrenheit" ? "fahrenheit" : "celsius"}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Weather request failed (${response.status})`);
  }
  const data = await response.json();
  const current = data?.current;
  if (!Number.isFinite(current?.temperature_2m) || !Number.isInteger(current?.weather_code) ||
      (current?.is_day !== 0 && current?.is_day !== 1)) {
    throw new Error("Weather response has no valid current conditions");
  }
  return {
    temperature: Math.round(current.temperature_2m),
    unit: unit === "fahrenheit" ? "°F" : "°C",
    ...weatherCondition(current.weather_code, current.is_day === 1),
    updatedAt: Date.now(),
  };
}
