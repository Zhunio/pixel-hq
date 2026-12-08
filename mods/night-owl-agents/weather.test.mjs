import assert from "node:assert/strict";
import { test } from "node:test";
import { currentWeather, CUENCA, weatherCondition, weatherLocation } from "./weather.js";

test("weather location starts in Cuenca and accepts a future detected location", () => {
  assert.equal(weatherLocation(undefined), CUENCA);
  assert.equal(weatherLocation({ name: "Invalid", latitude: 91, longitude: 0 }), CUENCA);
  assert.deepEqual(weatherLocation({ name: " Quito ", latitude: -0.18, longitude: -78.47 }),
    { name: "Quito", latitude: -0.18, longitude: -78.47 });
});

test("Open-Meteo returns rounded Celsius conditions for the selected coordinates", async t => {
  let requested;
  t.mock.method(globalThis, "fetch", async url => {
    requested = new URL(url);
    return { ok: true, json: async () => ({
      current: { temperature_2m: 15.6, weather_code: 2, is_day: 1 },
    }) };
  });
  const weather = await currentWeather(CUENCA, "celsius");
  assert.equal(requested.hostname, "api.open-meteo.com");
  assert.equal(requested.searchParams.get("latitude"), "-2.8953");
  assert.equal(requested.searchParams.get("longitude"), "-78.9963");
  assert.equal(requested.searchParams.get("temperature_unit"), "celsius");
  assert.equal(weather.temperature, 16);
  assert.equal(weather.unit, "°C");
  assert.equal(weather.label, "Partly cloudy");
  assert.ok(Number.isFinite(weather.updatedAt));
});

test("Fahrenheit and night conditions use the API unit and night symbol", async t => {
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(new URL(url).searchParams.get("temperature_unit"), "fahrenheit");
    return { ok: true, json: async () => ({
      current: { temperature_2m: 52.2, weather_code: 0, is_day: 0 },
    }) };
  });
  const weather = await currentWeather(CUENCA, "fahrenheit");
  assert.equal(weather.temperature, 52);
  assert.equal(weather.unit, "°F");
  assert.equal(weather.icon, "🌙");
});

test("unavailable or malformed weather is rejected instead of displaying fake conditions", async t => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 503 }));
  await assert.rejects(currentWeather(CUENCA, "celsius"), /503/);
  globalThis.fetch = async () => ({ ok: true, json: async () => ({
    current: { temperature_2m: null, weather_code: 0, is_day: 1 },
  }) });
  await assert.rejects(currentWeather(CUENCA, "celsius"), /no valid current conditions/);
});

test("weather codes reuse symbols for rain, snow, fog and storms", () => {
  assert.equal(weatherCondition(61, true).label, "Rain");
  assert.equal(weatherCondition(75, true).label, "Snow");
  assert.equal(weatherCondition(45, true).label, "Fog");
  assert.equal(weatherCondition(95, false).label, "Thunderstorm");
  assert.equal(weatherCondition(999, true).label, "Unknown");
});
