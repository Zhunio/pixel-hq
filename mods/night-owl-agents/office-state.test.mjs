import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { OfficeState } from "./office-state.js";

const morning = new Date(2026, 11, 5, 10).getTime();
const agent = status => ({ address: "a", status, space_name: "Home" });

test("office counts completed work once and keeps events for its ticker", () => {
  const office = new OfficeState();
  office.update([agent("working")], morning);
  assert.equal(office.update([agent("done")], morning + 120000).shipped, 1);
  assert.equal(office.today.workMs, 120000);
  office.update([agent("idle")], morning + 150000);
  assert.equal(office.today.shipped, 1);
  assert.equal(office.events[0].kind, "shipped");
});

test("waiting for input is not counted as completed work", () => {
  const office = new OfficeState();
  office.update([agent("working")], morning);
  office.update([agent("blocked")], morning + 60000);
  assert.equal(office.today.shipped, 0);
  assert.equal(office.today.bySpace.Home, 60000);
  assert.equal(office.events[0].kind, "needs");
});

test("day rollover limits work to today and does not modify the old layout's data", () => {
  const saved = { day: "2026-12-04", shipped: 8, workMs: 5000, bySpace: {} };
  const office = new OfficeState(saved);
  office.update([agent("working")], new Date(2026, 11, 4, 23, 59).getTime());
  office.update([agent("idle")], new Date(2026, 11, 5, 0, 1).getTime());
  assert.equal(office.today.day, "2026-12-05");
  assert.equal(office.today.shipped, 1);
  assert.equal(office.today.workMs, 60000);
  assert.equal(saved.shipped, 8);
});

function element() {
  const data = { kids: [], style: {}, motion: [] };
  const node = new Proxy(data, { get(target, key) {
    if (key in target) return target[key];
    if (key === "child") return child => { data.kids.push(child); return node; };
    if (key === "children") return children => { data.kids.push(...children); return node; };
    if (key === "loop") return (property, options) => { data.motion.push({ property, ...options }); return node; };
    if (key === "when") return (condition, apply) => { if (condition) apply(node); return node; };
    if (key === "frames") return (frames, period) => { data.style.frames = frames; data.style.framePeriod = period; return node; };
    return value => { data.style[key] = value ?? true; return node; };
  } });
  return node;
}

async function officeScene({
  agentList = [], terminalList = [], weatherStyle = "subtle", cachedWeather,
  modChecking = true, appWindow = { visible: true }, now,
  weatherFetch = async () => ({ ok: true, json: async () => ({
    current: { temperature_2m: 34, weather_code: 2, is_day: 1, time: "2026-12-08T09:15" },
    daily: { time: ["2026-12-08"], temperature_2m_max: [68.4], temperature_2m_min: [49.6] },
  }) }),
} = {}) {
  const storage = new Map();
  if (weatherStyle) storage.set("weather-preview-style", weatherStyle);
  if (cachedWeather) storage.set("weather-cuenca-f", JSON.stringify(cachedWeather));
  const requests = [];
  const context = vm.createContext({ testNow: () => now ?? Date.now(), localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  }, fetch: url => { requests.push(url); return weatherFetch(url); } }), cache = new Map(), commands = [];
  vm.runInContext("Date.now = testNow", context);
  const spaces = [{ id: "space-a", name: "First", status: "working" }, { id: "space-b", name: "Second", status: "blocked" }];
  async function load(url) {
    if (cache.has(url.href)) return cache.get(url.href);
    const module = new vm.SourceTextModule(await readFile(url, "utf8"), { context, identifier: url.href });
    cache.set(url.href, module);
    await module.link((name, parent) => {
      if (name.startsWith(".")) return load(new URL(name, parent.identifier));
      const values = name === "gpui-kit" ? { div: element, image: path => element().source(path), View: class {} } : {
        theme: () => ({ blocked: "#ff5370" }), settings: () => ({ font_size: 12 }),
        layout: () => ({ id: "sidebar", size: { px: 365 } }), checking: () => modChecking,
        window: () => appWindow,
        nextCommand: () => new Promise(() => {}),
        agents: () => agentList, terminals: () => terminalList, spaces: () => spaces, shared: () => undefined,
        run: (command, args) => commands.push({ command, args }),
      };
      return new vm.SyntheticModule(Object.keys(values), function () {
        for (const [key, value] of Object.entries(values)) this.setExport(key, value);
      }, { context });
    });
    return module;
  }
  const module = await load(new URL("./scene.js", import.meta.url));
  await module.evaluate();
  const office = await load(new URL("./office.js", import.meta.url));
  await office.evaluate();
  const main = await load(new URL("./main.js", import.meta.url));
  await main.evaluate();
  return { ...module.namespace, Office: office.namespace.Office, OfficeView: main.namespace.default, commands, requests, storage,
    setNow: value => { now = value; } };
}

function nodes(node) {
  return typeof node === "object" && node !== null ? [node, ...node.kids.flatMap(nodes)] : [];
}

test("weather cycles through seven designs, keeps the same live reading and persists the choice", async () => {
  const { Office } = await officeScene();
  const office = new Office();
  await office.weather.refresh();
  let notifications = 0;
  const cx = { notify: () => notifications++ };
  for (const [label, background, border] of [
    ["B · Subtle Text Pill", "#071c2a", "#365d7e"],
    ["C · Filled Pill (Muted)", "#2c4e79", undefined],
    ["L · Neon Glow (Accent)", undefined, undefined],
    ["D · Outline Pill", "#031521", "#eef5fb"],
    ["Glass Neon", undefined, undefined],
    ["Highlight Badge", undefined, undefined],
    ["Clock first", "#080b22", "#232a5c"],
  ]) {
    const rendered = nodes(office.render(365, 190 / 0.3, cx));
    const pill = rendered.find(node => node.style.id === "office-weather");
    assert.ok(pill.style.tooltip.includes(label));
    assert.ok(pill.style.tooltip.startsWith("Cuenca, Ecuador · 34°F"));
    assert.equal(pill.style.bg, background);
    assert.equal(pill.style.border_color, border);
    assert.equal(rendered.some(node => node.style.id === "office-wall-cloud"), false);
    assert.ok(nodes(pill).some(node => node.style.source === "mods/night-owl-agents/weather/partly-cloudy-day.svg"));
    assert.ok(nodes(pill).some(node => node.kids.includes("34°F")));
    assert.equal(nodes(pill).some(node => node.style.source === "mods/night-owl-agents/weather/neon-pill.svg"), label.startsWith("L"));
    const restored = new Office();
    const restoredPill = nodes(restored.render(365, 190 / 0.3)).find(node => node.style.id === "office-weather");
    assert.ok(restoredPill.style.tooltip.includes(label));
    pill.style.on_click({}, cx);
  }
  assert.equal(notifications, 7);
  const pill = nodes(office.render(365, 190 / 0.3)).find(node => node.style.id === "office-weather");
  assert.ok(pill.style.tooltip.includes("B ·"));
});

test("Glass Neon and Highlight Badge use distinct full-card gradient artwork and location pins", async () => {
  for (const [style, asset, label] of [
    ["glass", "glass-neon-soft", "Glass Neon"],
    ["highlight", "highlight-badge", "Highlight Badge"],
  ]) {
    const { Office } = await officeScene({ weatherStyle: style });
    const office = new Office();
    await office.weather.refresh();
    const rendered = nodes(office.render(365, 190 / 0.3));
    const widget = rendered.find(node => node.style.id === "office-weather");
    assert.ok(widget.style.tooltip.includes(label));
    assert.ok(rendered.some(node => node.style.source === "mods/night-owl-agents/weather/location.svg"));
    const background = rendered.find(node => node.style.source === `mods/night-owl-agents/weather/${asset}.svg`);
    assert.deepEqual([background.style.left, background.style.top, background.style.w, background.style.h],
      [-8, -8, widget.style.w + 16, widget.style.h + 16]);
    const artwork = await readFile(new URL(`./weather/${asset}.svg`, import.meta.url), "utf8");
    assert.ok(artwork.includes("<linearGradient"));
    assert.ok(artwork.includes("feGaussianBlur"));
    assert.ok(rendered.some(node => node.kids.includes("Cuenca")));
    assert.ok(rendered.some(node => node.kids.includes("H: 68°  L: 50°")));
  }
});

test("default weather pairs the monitor log background with a thicker blue frame and the monitor's animated stripe", async () => {
  const { Office, sceneLayout } = await officeScene({ weatherStyle: "clock", now: new Date(2026, 10, 24, 9).getTime() });
  const office = new Office();
  await office.weather.refresh();
  for (const width of [220, 300, 365, 480]) {
    const geometry = sceneLayout(width, 190 / 0.3);
    const card = office.weather.render(geometry, null);
    const rendered = nodes(card);
    assert.equal(rendered.some(node => node.style.id?.startsWith("office-clock")), false);
    assert.equal(nodes(office.render(width, 190 / 0.3)).filter(node => node.style.id === "office-clock").length, 1);
    assert.equal(card.style.h, 60, "weather bottom is 4px higher without moving its top or stripe");
    assert.equal(card.style.border, 2);
    assert.equal(rendered.some(node => node.style.id === "office-weather-inner-border"), false);
    assert.equal(card.style.bg, "#080b22");
    assert.equal(card.style.border_color, "#232a5c");
    assert.equal(card.style.rounded, 3);
    const gold = rendered.find(node => node.style.id === "office-weather-top-accent-gold");
    const mint = rendered.find(node => node.style.id === "office-weather-top-accent-mint");
    assert.equal(gold.style.bg, "#ecc48d");
    assert.equal(mint.style.bg, "#7fdbca");
    assert.equal(gold.style.h, 2);
    assert.equal(mint.style.h, 2);
    assert.equal(card.style.top + card.style.border + gold.style.top, geometry.wins[0].y - 3,
      "weather widget and stripe sit 4px below the panorama's outer top edge");
    assert.equal(-(card.style.border + gold.style.top + gold.style.h), 2,
      "weather stripe has a compact 2px gap above the frame");
    assert.equal(gold.style.top, mint.style.top);
    assert.deepEqual(JSON.parse(JSON.stringify(gold.motion)), [{ property: "opacity", from: 0.2, to: 1, period: 2600, easing: "ease-in-out" }]);
    assert.deepEqual(JSON.parse(JSON.stringify(mint.motion)), [{ property: "opacity", from: 1, to: 0.2, period: 2600, easing: "ease-in-out" }]);
    assert.ok(rendered.slice(1).filter(node => node !== gold && node !== mint).every(node => node.style.bg === undefined),
      "weather content has no separate background");
    if (width >= 365) {
      assert.ok(nodes(office.render(width, 190 / 0.3)).some(node => node.style.bg === card.style.bg && node.style.id !== "office-weather"),
        "weather background matches the actual monitor log panel");
    }
    assert.equal(card.style.top, geometry.wins[0].y + 1);
    const wallLeft = geometry.wins[0].x + geometry.wins[0].w + 8;
    assert.equal(card.style.left - wallLeft, geometry.W - card.style.left - card.style.w);
    assert.equal(rendered.find(node => node.style.id === "office-weather-temperature").style.text_size,
      width <= 300 ? 12 : width === 365 ? 20 : 21);
    assert.equal(rendered.find(node => node.style.id === "office-weather-temperature").style.font_family, "Menlo");
    assert.equal(rendered.find(node => node.style.id === "office-weather-temperature").style.font_bold, true);
    assert.equal(rendered.find(node => node.style.id === "office-weather-current").style.justify_center, true);
    const icon = rendered.find(node => node.style.id === "office-weather-icon");
    const iconSlot = rendered.find(node => node.style.id === "office-weather-icon-slot");
    assert.equal(icon.style.absolute, true);
    assert.equal(icon.style.size, iconSlot.style.w + 4, "icon grows 4px without taking space from the temperature");
    assert.equal(icon.style.left + icon.style.size / 2, iconSlot.style.w / 2, "horizontal center is unchanged");
    assert.equal(icon.style.top + icon.style.size / 2, iconSlot.style.h / 2 - 4,
      "larger icon is raised another 2px without moving the text");
    assert.equal(rendered.find(node => node.style.id === "office-weather-current").style.gap, width <= 300 ? 2 : 4);
    assert.equal(rendered.find(node => node.style.id === "office-weather-current").style.left, -3);
    assert.equal(iconSlot.style.w,
      width === 220 ? 18 : width === 300 ? 24 : 34);
    assert.equal(rendered.some(node => node.style.id === "office-clock-date"), false);
    assert.deepEqual(rendered.find(node => node.style.id === "office-weather-temperature").kids, ["34°F"]);
    assert.equal(rendered.some(node => node.style.id === "office-weather-city"), false);
    assert.equal(rendered.find(node => node.style.id === "office-weather-condition").style.text_color, "#e5e9f5",
      "condition keeps the approved brighter white");
    assert.deepEqual(rendered.find(node => node.style.id === "office-weather-condition").kids, ["Partly cloudy"]);
    assert.deepEqual(rendered.find(node => node.style.id === "office-weather-range").kids,
      [width <= 300 ? "H 68° L 50°" : "H 68° · L 50°"]);
    assert.equal(rendered.find(node => node.style.id === "office-weather-range").style.top, -2,
      "high/low sits 2px higher for clearance above the bottom border");
    const summary = rendered.find(node => node.style.id === "office-weather-summary");
    assert.equal(summary.style.top, -3, "condition sits 3px higher, separate from the high/low row");
    assert.deepEqual(summary.kids.map(node => node.style.id), ["office-weather-condition"]);
    assert.equal(summary.style.justify_center, true, "condition is centered on its own row");
    assert.equal(summary.style.text_size, width <= 300 ? 7 : 9);
    const content = ["office-weather-current", "office-weather-summary", "office-weather-range"]
      .map(id => rendered.find(node => node.style.id === id));
    assert.ok(content.reduce((height, node) => height + node.style.h, 0) + 2 * card.style.py + 2 * card.style.border <= card.style.h,
      "the main row, condition and high/low fit inside the approved frame without changing its size");
    assert.ok(card.style.tooltip.includes("H: 68°  L: 50°"));
    assert.ok(card.style.accessibility_label.includes("Cuenca, Ecuador: 34°F"));
    assert.ok(card.style.left > geometry.wins[0].x + geometry.wins[0].w);
    assert.ok(card.style.top + card.style.h + 6 <= geometry.rackTop);
    assert.ok(card.style.left + card.style.w <= width);
  }

  assert.ok(nodes(office.render(365, 182 / 0.3)).some(node => node.style.id === "office-clock"));
  assert.ok(nodes(office.render(365, 80 / 0.3)).some(node => node.style.id === "office-clock"),
    "clock remains independent of weather-card visibility when the frame has room");
});

test("panorama clock remains available without weather and handles midnight, noon and minute changes", async () => {
  const { Office, setNow } = await officeScene({ weatherStyle: "clock" });
  const office = new Office();
  for (const [hour, minute, time, period] of [[0, 0, "12:00", "AM"], [12, 0, "12:00", "PM"], [22, 9, "10:09", "PM"], [22, 10, "10:10", "PM"]]) {
    setNow(new Date(2026, 10, 24, hour, minute).getTime());
    const rendered = nodes(office.render(365, 190 / 0.3));
    assert.deepEqual(rendered.find(node => node.style.id === "office-clock-time").kids, [time]);
    assert.deepEqual(rendered.find(node => node.style.id === "office-clock-period").kids, [period]);
    assert.deepEqual(rendered.find(node => node.style.id === "office-weather-temperature").kids, ["—°F"]);
    assert.deepEqual(rendered.find(node => node.style.id === "office-weather-range").kids, ["H —° · L —°"]);
    const clock = rendered.find(node => node.style.id === "office-clock");
    assert.equal(clock.style.accessibility_label, `${time} ${period}, TUESDAY, 24 NOVEMBER. Local time.`);
    assert.equal(clock.style.tooltip, `${time} ${period} · TUESDAY, 24 NOVEMBER · Local time`);
  }
});

test("city emoji switches at fixed local-clock boundaries without weather data", async () => {
  const { Office, setNow } = await officeScene({ weatherStyle: "clock" });
  const office = new Office();
  for (const [hour, minute, city, time, period] of [
    [0, 0, "🌙 CUENCA", "12:00", "AM"],
    [5, 59, "🌙 CUENCA", "5:59", "AM"],
    [6, 0, "☀️ CUENCA", "6:00", "AM"],
    [16, 59, "☀️ CUENCA", "4:59", "PM"],
    [17, 0, "🌤️ CUENCA", "5:00", "PM"],
    [17, 59, "🌤️ CUENCA", "5:59", "PM"],
    [18, 0, "🌒 CUENCA", "6:00", "PM"],
    [18, 59, "🌒 CUENCA", "6:59", "PM"],
    [19, 0, "🌙 CUENCA", "7:00", "PM"],
    [23, 59, "🌙 CUENCA", "11:59", "PM"],
  ]) {
    setNow(new Date(2026, 10, 24, hour, minute).getTime());
    const rendered = nodes(office.render(365, 190 / 0.3));
    assert.deepEqual(rendered.find(node => node.style.id === "office-clock-city").kids, [city], `${hour}:${minute}`);
    assert.deepEqual(rendered.find(node => node.style.id === "office-clock-time").kids, [time]);
    assert.deepEqual(rendered.find(node => node.style.id === "office-clock-period").kids, [period]);
    assert.deepEqual(rendered.find(node => node.style.id === "office-weather-temperature").kids, ["—°F"]);
  }
});

test("city precedes the local time in a responsive frame without covering building targets", async () => {
  const { Office, sceneLayout } = await officeScene({ now: new Date(2026, 10, 24, 12).getTime() });
  const office = new Office();
  for (const [width, wallHeight] of [[224, 182], [300, 190], [365, 190], [480, 240]]) {
    const geometry = sceneLayout(width, wallHeight / 0.3);
    const rendered = nodes(office.render(width, wallHeight / 0.3));
    const clock = rendered.find(node => node.style.id === "office-clock");
    const window = geometry.wins[0];
    assert.equal(rendered.filter(node => node.style.id === "office-clock").length, 1);
    assert.equal(clock.style.left + clock.style.w / 2, window.x + window.w / 2);
    assert.equal(clock.style.top, Math.max(0, window.y - 12.5));
    const frame = rendered.find(node => node.style.id === "office-panorama-frame");
    const purpleLine = nodes(frame).find(node => node.style.bg === "#8063c8" && node.style.h === 1);
    assert.equal(clock.style.top + clock.style.h / 2, purpleLine.style.top + purpleLine.style.h / 2,
      "purple window border passes exactly through the clock's vertical center");
    assert.ok(clock.style.left >= 0 && clock.style.left + clock.style.w <= width);
    assert.ok(clock.style.top >= 0 && clock.style.top + clock.style.h <= wallHeight);
    assert.equal(clock.style.w, width === 224 ? 104 : 124);
    assert.ok(clock.style.left >= window.x && clock.style.left + clock.style.w <= window.x + window.w);
    assert.deepEqual(clock.kids.map(node => node.style.id), ["office-clock-city", "office-clock-time", "office-clock-period"]);
    const city = rendered.find(node => node.style.id === "office-clock-city");
    const time = rendered.find(node => node.style.id === "office-clock-time");
    assert.deepEqual(city.kids, ["☀️ CUENCA"]);
    assert.equal(city.style.text_size, time.style.text_size, "city and time use exactly the same size");
    assert.equal(city.style.font_bold, true);
    assert.equal(time.style.font_bold, true);
    const period = rendered.find(node => node.style.id === "office-clock-period");
    assert.equal(period.style.text_size, time.style.text_size);
    assert.equal(period.style.font_bold, true);
    const estimatedTextWidth = (7 + 5 + 2) * time.style.text_size * 0.61 + time.style.text_size * 1.2;
    assert.ok(estimatedTextWidth + 2 * clock.style.px + 2 * clock.style.gap + 2 <= clock.style.w,
      "matched city/time/period sizes reserve room for the emoji and longest time");
    assert.equal(city.style.text_color, "#e5e9f5");
    assert.equal(clock.style.h, 22);
    assert.equal(clock.style.line_height, width === 224 ? "10px" : "12px", "approved vertical line spacing is unchanged");
    assert.ok(clock.style.h - Number.parseInt(clock.style.line_height) - 2 >= 8, "normal frame leaves at least 4px breathing room above and below its line");
    assert.equal(clock.style.bg, "#080b22");
    assert.equal(clock.style.font_family, "Menlo", "clock uses the same font family as the weather temperature");
    assert.equal(clock.style.border_color, "#7661a8");
    assert.equal(clock.style.rounded, 3);
    assert.equal(clock.style.border_1, true);
    assert.ok(geometry.buildings.every(building => clock.style.top + clock.style.h <= building.y - 4));
    assert.equal(rendered.find(node => node.style.id === "office-clock-time").style.text_color, "#f5f1dd");
    assert.equal(rendered.find(node => node.style.id === "office-clock-period").style.text_color, "#92b8ef");
    assert.equal(rendered.find(node => node.style.id === "office-clock-time").style.text_size, width === 224 ? 9 : 11);
    assert.equal(rendered.find(node => node.style.id === "office-clock-period").style.text_size, width === 224 ? 9 : 11);
    assert.ok(clock.kids.every(node => node.style.flex_none), "city and time never flex-shrink into one another");
  }
  const compact = nodes(office.render(365, 80 / 0.3)).find(node => node.style.id === "office-clock");
  assert.equal(compact.style.h, 14, "very short offices retain a proportionally smaller clock instead of hiding it");
  assert.equal(compact.style.w, 104);
  assert.equal(compact.style.line_height, "10px");
  const compactCity = nodes(compact).find(node => node.style.id === "office-clock-city");
  const compactTime = nodes(compact).find(node => node.style.id === "office-clock-time");
  assert.equal(compactCity.style.text_size, 9);
  assert.equal(compactCity.style.text_size, compactTime.style.text_size);
  assert.equal(compactCity.style.font_bold, true);
  assert.equal(compactTime.style.font_bold, true);
  const compactPeriod = nodes(compact).find(node => node.style.id === "office-clock-period");
  assert.equal(compactPeriod.style.text_size, 9);
  assert.equal(compactPeriod.style.font_bold, true);
  assert.equal(nodes(office.render(160, 190 / 0.3)).some(node => node.style.id === "office-clock"), false,
    "panoramas too narrow for city and time hide the clock instead of colliding");
  assert.equal(nodes(office.render(220, 190 / 0.3)).find(node => node.style.id === "office-clock").style.w, 104,
    "the smaller text fits the longest time inside a narrow panorama");
});

test("clock frame fits its current time instead of reserving empty horizontal space", async () => {
  const { Office, setNow } = await officeScene();
  const office = new Office();
  for (const [hour, width] of [[9, 117], [10, 124]]) {
    setNow(new Date(2026, 10, 24, hour).getTime());
    const clock = nodes(office.render(365, 190 / 0.3)).find(node => node.style.id === "office-clock");
    assert.equal(clock.style.w, width);
    assert.equal(clock.style.px, 5);
    assert.equal(clock.style.gap, 2);
  }
});

test("local clock notifies only on visible minute changes and resumes after being hidden", async () => {
  const appWindow = { visible: true };
  const { OfficeView, setNow } = await officeScene({ modChecking: false, appWindow, now: 60000 });
  const timers = new Map();
  let notifications = 0;
  const cx = { spawn: () => {}, notify: () => notifications++,
    timer: { every: (ms, task) => timers.set(ms, task) } };
  const view = new OfficeView();
  view.init({}, cx);
  timers.get(1000)(cx);
  setNow(119999);
  timers.get(1000)(cx);
  assert.equal(notifications, 0);
  setNow(120000);
  timers.get(1000)(cx);
  timers.get(1000)(cx);
  assert.equal(notifications, 1);
  appWindow.visible = false;
  setNow(180000);
  timers.get(1000)(cx);
  assert.equal(notifications, 1);
  appWindow.visible = true;
  timers.get(1000)(cx);
  assert.equal(notifications, 2);
});

test("weather pill stays above the rack and outside the skyline at sidebar widths, hiding on short walls", async () => {
  const { Office, sceneLayout } = await officeScene();
  const office = new Office();
  for (const width of [220, 300, 365, 480]) {
    const geometry = sceneLayout(width, 190 / 0.3);
    const pill = nodes(office.render(width, 190 / 0.3)).find(node => node.style.id === "office-weather");
    assert.ok(pill.style.left > geometry.wins[0].x + geometry.wins[0].w);
    assert.ok(pill.style.left + pill.style.w <= width);
    assert.ok(pill.style.top + pill.style.h + 10 <= geometry.rackTop);
    assert.equal(pill.style.left + pill.style.w / 2, geometry.rackX + geometry.rackW / 2);
    assert.equal(pill.style.top, Math.round((geometry.rackTop - pill.style.h) / 2));
  }
  assert.equal(nodes(office.render(365, 80 / 0.3)).some(node => node.style.id === "office-weather"), false);
  const compact = nodes(office.render(365, 182 / 0.3)).find(node => node.style.id === "office-weather");
  assert.ok(compact, "the complete card fits the live, slightly shorter office viewport");
  assert.ok(compact.style.top + compact.style.h + 6 <= sceneLayout(365, 182 / 0.3).rackTop);
});

test("Cuenca weather requests Fahrenheit without a key and defaults to the clock-first design", async () => {
  const { Office, requests } = await officeScene({ weatherStyle: null });
  const office = new Office();
  let rendered = nodes(office.render(365, 190 / 0.3));
  assert.ok(rendered.some(node => node.kids.includes("—°F")));
  await office.weather.refresh();
  rendered = nodes(office.render(365, 190 / 0.3));
  assert.ok(rendered.some(node => node.kids.includes("34°F")));
  assert.ok(rendered.some(node => node.style.id === "office-clock"));
  const url = new URL(requests[0]);
  assert.equal(url.hostname, "api.open-meteo.com");
  assert.equal(url.searchParams.get("latitude"), "-2.8953");
  assert.equal(url.searchParams.get("longitude"), "-78.9963");
  assert.equal(url.searchParams.get("temperature_unit"), "fahrenheit");
  assert.equal(url.searchParams.get("daily"), "temperature_2m_max,temperature_2m_min");
  assert.equal(url.searchParams.get("forecast_days"), "1");
  assert.equal(url.searchParams.get("timezone"), "America/Guayaquil");
  assert.equal(url.searchParams.has("apikey"), false);
  const pill = rendered.find(node => node.style.id === "office-weather");
  assert.ok(pill.style.tooltip.includes("Open-Meteo (CC BY 4.0)"));
  await office.weather.refresh();
  assert.equal(requests.length, 1, "fresh data prevents repeated network calls");
});

test("weather shows Cuenca above the temperature and today's Fahrenheit high and low below", async () => {
  const { Office } = await officeScene({ weatherStyle: "neon" });
  const office = new Office();
  await office.weather.refresh();
  const rendered = nodes(office.render(365, 190 / 0.3));
  const widget = rendered.find(node => node.style.id === "office-weather");
  assert.deepEqual(widget.kids.map(node => node.style.id).filter(Boolean),
    ["office-weather-city", "office-weather-pill", "office-weather-range"]);
  assert.ok(rendered.find(node => node.style.id === "office-weather-city").kids.includes("Cuenca"));
  assert.ok(rendered.find(node => node.style.id === "office-weather-range").kids.includes("H: 68°  L: 50°"));
  assert.ok(widget.style.tooltip.includes("H: 68°  L: 50° (°F) · 2026-12-08"));
  assert.equal(widget.style.h, 64);
  assert.deepEqual(widget.kids.filter(node => node.style.id).map(node => node.style.h), [12, 24, 12]);
  assert.equal(widget.style.py, 8);
  assert.equal(widget.style.rounded, 14);
  const border = widget.kids.find(node => node.style.source === "mods/night-owl-agents/weather/neon-pill.svg");
  assert.deepEqual([border.style.left, border.style.top, border.style.w, border.style.h],
    [-8, -8, widget.style.w + 16, widget.style.h + 16]);
  assert.equal(rendered.find(node => node.style.id === "office-weather-pill").style.border_color, undefined);
  const restored = new Office();
  assert.ok(nodes(restored.render(365, 190 / 0.3)).some(node => node.kids.includes("H: 68°  L: 50°")));
});

test("weather hierarchy emphasizes the current temperature without loosening the compact layout", async () => {
  const { Office } = await officeScene({ weatherStyle: "neon" });
  const office = new Office();
  await office.weather.refresh();
  for (const [width, expectedSizes] of [[220, [9, 14, 8]], [365, [11, 20, 10]], [480, [11, 20, 10]]]) {
    const rendered = nodes(office.render(width, 190 / 0.3));
    const city = rendered.find(node => node.style.id === "office-weather-city");
    const temperature = rendered.find(node => node.style.id === "office-weather-temperature");
    const range = rendered.find(node => node.style.id === "office-weather-range");
    const current = rendered.find(node => node.style.id === "office-weather-pill");
    assert.deepEqual([city.style.text_size, temperature.style.text_size, range.style.text_size], expectedSizes);
    assert.equal(temperature.style.font_bold, true);
    assert.deepEqual([city.style.line_height, temperature.style.line_height, range.style.line_height], ["12px", "24px", "12px"]);
    assert.equal(current.style.justify_center, true);
    assert.ok(nodes(city).some(node => node.style.source === "mods/night-owl-agents/weather/location.svg"));
  }
});

test("long Fahrenheit readings reduce their size to stay beside the icon", async () => {
  const { Office } = await officeScene({
    weatherFetch: async () => ({ ok: true, json: async () => ({
      current: { temperature_2m: -12, weather_code: 3, is_day: 0 },
    }) }),
  });
  const office = new Office();
  await office.weather.refresh();
  const temperature = nodes(office.render(365, 190 / 0.3)).find(node => node.style.id === "office-weather-temperature");
  assert.ok(temperature.kids.includes("-12°F"));
  assert.equal(temperature.style.text_size, 18);
});

test("missing, invalid or mismatched daily ranges show dashes without hiding current weather", async () => {
  for (const daily of [
    undefined,
    { time: ["2026-12-08"], temperature_2m_max: [null], temperature_2m_min: [null] },
    { time: ["2026-12-08"], temperature_2m_max: [45], temperature_2m_min: [60] },
    { time: ["2026-12-09"], temperature_2m_max: [68], temperature_2m_min: [50] },
  ]) {
    const { Office } = await officeScene({ weatherFetch: async () => ({
      ok: true, json: async () => ({
        current: { temperature_2m: 62, weather_code: 3, is_day: 1, time: "2026-12-08T09:15" }, daily,
      }),
    }) });
    const office = new Office();
    await office.weather.refresh();
    const rendered = nodes(office.render(365, 190 / 0.3));
    assert.ok(rendered.some(node => node.kids.includes("62°F")));
    assert.ok(rendered.some(node => node.kids.includes("H: —°  L: —°")));
  }
});

test("a recent current-only cache refreshes immediately to retrieve the new daily range", async () => {
  const { Office, requests } = await officeScene({
    cachedWeather: { current: { temperature_2m: 62, weather_code: 3, is_day: 1 }, fetchedAt: Date.now() },
  });
  const office = new Office();
  await office.weather.refresh();
  assert.equal(requests.length, 1);
  assert.ok(nodes(office.render(365, 190 / 0.3)).some(node => node.kids.includes("H: 68°  L: 50°")));
});

test("weather condition codes select bundled full-color Meteocons, including night and precipitation", async () => {
  for (const [weather_code, is_day, icon] of [
    [0, 1, "clear-day"], [1, 0, "clear-night"], [2, 0, "partly-cloudy-night"],
    [3, 1, "overcast"], [45, 1, "fog"], [48, 0, "fog"],
    [51, 1, "drizzle"], [57, 1, "sleet"], [67, 1, "sleet"],
    [61, 1, "rain"], [82, 1, "rain"], [75, 1, "snow"], [86, 1, "snow"],
    [95, 1, "thunderstorms-day"], [99, 0, "thunderstorms-night"],
  ]) {
    const { Office } = await officeScene({ weatherFetch: async () => ({
      ok: true, json: async () => ({ current: { temperature_2m: 61.7, weather_code, is_day } }),
    }) });
    const office = new Office();
    await office.weather.refresh();
    const rendered = nodes(office.render(365, 190 / 0.3));
    assert.ok(rendered.some(node => node.style.source === `mods/night-owl-agents/weather/${icon}.svg`), icon);
    assert.ok(rendered.some(node => node.kids.includes("62°F")));
    assert.ok((await readFile(new URL(`./weather/${icon}.svg`, import.meta.url), "utf8")).includes("<svg"));
  }
});

test("weather failures show unavailable or retain a clearly marked cached reading", async () => {
  for (const weatherFetch of [
    async () => { throw new Error("Offline"); },
    async () => ({ ok: false, status: 503 }),
    async () => ({ ok: true, json: async () => ({ current: { temperature_2m: null } }) }),
    async () => ({ ok: true, json: async () => ({ current: { temperature_2m: 60, weather_code: 999, is_day: 1 } }) }),
  ]) {
    const { Office } = await officeScene({ weatherFetch });
    const office = new Office();
    await office.weather.refresh();
    const rendered = nodes(office.render(365, 190 / 0.3));
    assert.ok(rendered.some(node => node.kids.includes("—°F")));
    assert.ok(rendered.find(node => node.style.id === "office-weather").style.tooltip.includes("Weather unavailable"));
  }
  const { Office, requests } = await officeScene({
    cachedWeather: { current: { temperature_2m: 59.2, weather_code: 3, is_day: 1 }, fetchedAt: Date.now() - 16 * 60000 },
    weatherFetch: async () => { throw new Error("Offline"); },
  });
  const office = new Office();
  await office.weather.refresh();
  const rendered = nodes(office.render(365, 190 / 0.3));
  assert.equal(requests.length, 1);
  assert.ok(rendered.some(node => node.kids.includes("59°F")));
  assert.ok(rendered.find(node => node.style.id === "office-weather").style.tooltip.includes("last known weather"));
});

test("expired weather is not displayed and concurrent refreshes share one request", async () => {
  let finish;
  const response = new Promise(resolve => { finish = resolve; });
  const { Office, requests } = await officeScene({
    cachedWeather: { current: { temperature_2m: 90, weather_code: 0, is_day: 1 }, fetchedAt: Date.now() - 25 * 3600000 },
    weatherFetch: () => response,
  });
  const office = new Office();
  assert.ok(nodes(office.render(365, 190 / 0.3)).some(node => node.kids.includes("—°F")));
  const first = office.weather.refresh();
  await office.weather.refresh();
  assert.equal(requests.length, 1);
  finish({ ok: true, json: async () => ({ current: { temperature_2m: 60, weather_code: 0, is_day: 1 } }) });
  await first;
  assert.ok(nodes(office.render(365, 190 / 0.3)).some(node => node.kids.includes("60°F")));
});

test("mod checks never start weather requests or background tasks", async () => {
  const { OfficeView, requests } = await officeScene();
  const view = new OfficeView();
  view.init({}, { spawn() { assert.fail("mod checks must not spawn background tasks"); } });
  assert.equal(requests.length, 0);
});

test("weather refreshes after one minute and reuses a younger reading", async () => {
  const { Office, requests } = await officeScene();
  const office = new Office();
  await office.weather.refresh();
  office.weather.data.fetchedAt = Date.now() - 30000;
  await office.weather.refresh();
  assert.equal(requests.length, 1, "a reading younger than one minute is reused");
  office.weather.data.fetchedAt = Date.now() - 60001;
  await office.weather.refresh();
  assert.equal(requests.length, 2, "a one-minute-old reading is refreshed");
});

test("one-minute weather timer skips hidden windows", async () => {
  const appWindow = { visible: true };
  const { OfficeView } = await officeScene({ modChecking: false, appWindow });
  const timers = new Map(), tasks = [];
  const cx = { spawn: task => tasks.push(task), timer: { every: (ms, task) => timers.set(ms, task) } };
  new OfficeView().init({}, cx);
  assert.ok(timers.has(60000), "weather has a one-minute timer");
  const before = tasks.length;
  appWindow.visible = false;
  timers.get(60000)(cx);
  assert.equal(tasks.length, before, "hidden windows make no scheduled weather request");
  appWindow.visible = true;
  timers.get(60000)(cx);
  assert.equal(tasks.length, before + 1, "visible windows schedule a weather refresh");
});

test("ticker uses readable nine-pixel text inside a taller box with room to scroll", async () => {
  const { Office, sceneLayout } = await officeScene();
  const office = new Office();
  const geometry = sceneLayout(365, 190 / 0.3);
  assert.equal(geometry.board.h, 22);
  assert.ok(geometry.board.y >= geometry.wins[0].y + geometry.wins[0].h + 10);
  assert.ok(geometry.board.y + geometry.board.h <= geometry.base - 6);
  const text = nodes(office.render(365, 190 / 0.3))
    .find(node => node.style.id === "office-ticker-text");
  assert.equal(text.style.text_size, 9);
  assert.equal(text.style.h, 18);
  const availableWidth = text.style.w - 2;
  assert.ok(text.style.frames.every(frame => Array.from(frame).length * 9 * 0.61 <= availableWidth));
});

test("ticker describes finished work in plain language and hides past input requests", async () => {
  const { Office } = await officeScene();
  const office = new Office();
  const now = Date.now();
  for (const [elapsed, expected] of [
    [0, "PIXEL-HQ FINISHED (JUST NOW)"],
    [5 * 60000, "PIXEL-HQ FINISHED (5 MIN AGO)"],
    [60 * 60000, "PIXEL-HQ FINISHED (1 HR AGO)"],
  ]) {
    office.state.events = [
      { who: "PIXEL-HQ", kind: "shipped", at: now - elapsed },
      { who: "PIXEL-HQ", kind: "needs", at: now - 10 * 60000 },
    ];
    const rendered = nodes(office.render(365, 190 / 0.3));
    const ticker = rendered.find(node => node.style.id === "office-ticker");
    assert.equal(ticker.style.tooltip, `${expected}\n0 SESSIONS FINISHED (TODAY)`);
    const text = rendered.find(node => node.style.id === "office-ticker-text");
    assert.ok(text.style.frames[0].startsWith("PIXEL-HQ FINISHED"));
  }
  office.state.today.shipped = 1;
  const ticker = nodes(office.render(365, 190 / 0.3))
    .find(node => node.style.id === "office-ticker");
  assert.ok(ticker.style.tooltip.endsWith("1 SESSION FINISHED (TODAY)"));
});

test("ticker shows combined work time with readable units and today inside parentheses", async () => {
  const { Office } = await officeScene();
  const office = new Office();
  office.render(365, 190 / 0.3);
  for (const [workMs, expected] of [
    [0, "0 SESSIONS FINISHED (TODAY)"],
    [59999, "0 SESSIONS FINISHED (TODAY)"],
    [60000, "0 SESSIONS FINISHED (TODAY)\n🤖 WORKED (1MIN TODAY)"],
    [5 * 60000, "0 SESSIONS FINISHED (TODAY)\n🤖 WORKED (5MIN TODAY)"],
    [60 * 60000, "0 SESSIONS FINISHED (TODAY)\n🤖 WORKED (1H TODAY)"],
    [1084 * 60000, "0 SESSIONS FINISHED (TODAY)\n🤖 WORKED (18H 4MIN TODAY)"],
  ]) {
    office.state.today.workMs = workMs;
    const rendered = nodes(office.render(365, 190 / 0.3));
    const ticker = rendered.find(node => node.style.id === "office-ticker");
    assert.equal(ticker.style.tooltip, expected);
    const text = rendered.find(node => node.style.id === "office-ticker-text");
    assert.ok(text.style.frames.every(frame => frame.isWellFormed()), "scrolling must not split emoji characters");
  }
});

test("ticker describes session context as conversation fullness starting at eighty percent", async () => {
  const { Office } = await officeScene({
    agentList: [
      { address: "a", status: "working", space_name: "pixel-hq" },
      { address: "b", status: "working", space_name: "other" },
      { address: "c", status: "working", space_name: "below" },
    ],
    terminalList: [
      { address: "a", labels: { "agent.context": "85" } },
      { address: "b", labels: { "agent.context": "80" } },
      { address: "c", labels: { "agent.context": "79" } },
    ],
  });
  const ticker = nodes(new Office().render(365, 190 / 0.3))
    .find(node => node.style.id === "office-ticker");
  assert.equal(ticker.style.tooltip,
    "0 SESSIONS FINISHED (TODAY)\nPIXEL-HQ 💬 CONTEXT (85% FULL)\nOTHER 💬 CONTEXT (80% FULL)");
});

test("ticker shows helper counts compactly and hides zero helpers", async () => {
  const terminal = { address: "a", labels: { "agent.threads": "0" } };
  const { Office } = await officeScene({
    agentList: [{ address: "a", status: "working", space_name: "pixel-hq" }],
    terminalList: [terminal],
  });
  const office = new Office();
  for (const [count, expected] of [
    ["0", "0 SESSIONS FINISHED (TODAY)"],
    ["1", "0 SESSIONS FINISHED (TODAY)\n🤖 ×1 WORKING"],
    ["2", "0 SESSIONS FINISHED (TODAY)\n🤖 ×2 WORKING"],
  ]) {
    terminal.labels["agent.threads"] = count;
    const ticker = nodes(office.render(365, 190 / 0.3))
      .find(node => node.style.id === "office-ticker");
    assert.equal(ticker.style.tooltip, expected);
  }
});

test("blocked alerts add an age after one minute and clear when unblocked", async () => {
  const now = Date.now();
  const blockedAgent = { address: "a", status: "blocked", space_name: "pixel-hq", since: now };
  const agentList = [blockedAgent];
  const { Office } = await officeScene({ agentList });
  const office = new Office();
  const alert = () => nodes(office.render(365, 190 / 0.3))
    .find(node => node.style.id === "office-ticker").style.tooltip;

  assert.equal(alert(), "! PIXEL-HQ NEEDS YOU");
  blockedAgent.since = now - 45000;
  assert.equal(alert(), "! PIXEL-HQ NEEDS YOU");
  blockedAgent.since = now - 5 * 60000;
  assert.equal(alert(), "! PIXEL-HQ NEEDS YOU (5 MIN AGO)");
  blockedAgent.since = now - 60 * 60000;
  assert.equal(alert(), "! PIXEL-HQ NEEDS YOU (1 HR AGO)");
  agentList.push({ address: "b", status: "blocked", space_name: "pixel-hq", since: now });
  assert.equal(alert(), "! 2 AGENTS NEED YOU");
  for (const agent of agentList) agent.status = "working";
  assert.equal(alert(), "0 SESSIONS FINISHED (TODAY)");
});

test("blocked alerts use the observed status time when no timestamp is supplied", async () => {
  const { Office } = await officeScene({
    agentList: [{ address: "a", status: "blocked", space_name: "pixel-hq" }],
  });
  const office = new Office();
  office.render(365, 190 / 0.3);
  office.state.changed.get("a").at = Date.now() - 5 * 60000;
  const ticker = nodes(office.render(365, 190 / 0.3))
    .find(node => node.style.id === "office-ticker");
  assert.equal(ticker.style.tooltip, "! PIXEL-HQ NEEDS YOU (5 MIN AGO)");
});

test("a scattered quarter of each tower's windows fade consistently across phases and sizes", async () => {
  const { scene } = await officeScene();
  for (const width of [220, 365, 600]) {
    const night = nodes(scene(width, 660, { now: new Date(2026, 11, 6, 23) }))
      .filter(node => String(node.style.id).startsWith("office-window-blink-"));
    for (const hour of [6, 12, 18, 23]) {
      const rendered = nodes(scene(width, 660, { now: new Date(2026, 11, 6, hour) }));
      assert.ok(!rendered.some(node => String(node.style.id).startsWith("office-rooftop-beacon-")));
      const beacons = rendered.filter(node => String(node.style.id).startsWith("office-window-blink-"));
      for (let index = 0; index < 12; index++) {
        const windows = rendered.filter(node => String(node.style.id).startsWith(`office-city-light-${index}-`));
        const animated = beacons.filter(node => String(node.style.id).startsWith(`office-window-blink-${index}-`));
        assert.equal(animated.length, Math.ceil(windows.length / 4), `tower ${index} animates 25%, rounded up`);
        assert.equal(new Set(animated.map(node => node.kids[0].style.id)).size, animated.length);
        assert.equal(new Set(animated.map(node => node.motion[0].period)).size, animated.length,
          "each window has its own fade rhythm");
        if (width === 600 && index === 8) {
          assert.ok(new Set(animated.map(node => node.kids[0].style.left)).size >= 2,
            "the tall tower's selection spans multiple columns");
          assert.ok(new Set(animated.map(node => node.kids[0].style.top)).size >= 3,
            "the tall tower's selection spans multiple floors");
          assert.equal(new Set(animated.map(node => node.motion[0].from)).size, 2,
            "some windows brighten while others dim");
        }
      }
      assert.deepEqual(beacons.map(node => node.kids[0].style.id),
        night.map(node => node.kids[0].style.id));
      for (const beacon of beacons) {
        assert.ok(String(beacon.kids[0].style.id).startsWith("office-city-light-"));
        assert.ok(beacon.kids.length >= 1 && beacon.kids.length <= 2,
          "pane and any inset warm core fade together; small windows have no core");
        assert.equal(beacon.motion.length, 1);
        assert.equal(beacon.motion[0].property, "opacity");
        assert.deepEqual([beacon.motion[0].from, beacon.motion[0].to].sort(), [0.2, 1]);
        assert.ok(beacon.motion[0].period >= 2000 && beacon.motion[0].period <= 3600);
      }
    }
  }
});

test("daytime keeps most window lights off and dawn has fewer lights than dusk and night", async () => {
  const { scene } = await officeScene();
  const counts = [];
  for (const [hour, color] of [[6, "#edb06b"], [12, "#d7eff9"], [18, "#f39b35"], [23, "#f4a033"]]) {
    const windows = nodes(scene(365, 660, { now: new Date(2026, 11, 6, hour) }))
      .filter(node => String(node.style.id).startsWith("office-city-light-"));
    const lit = windows.filter(node => node.style.bg === color).length;
    counts.push(lit);
    if (hour === 12) {
      assert.ok(lit < windows.length * 0.1, "at least 90% of daytime window lights stay off");
    }
  }
  assert.ok(counts[1] < counts[0], "day has fewer lights than dawn");
  assert.ok(counts[0] < counts[3], "dawn has fewer lights than night");
  assert.equal(counts[2], counts[3], "dusk retains nighttime occupancy");
});

test("wall shading and a deep floor add dimension without changing workstation geometry", async () => {
  const { scene, sceneLayout, OFFICE_FLOOR_DEPTH } = await officeScene();
  for (const width of [220, 351, 365, 480, 600]) {
    for (const height of [150, 190, 230]) {
      const geometry = sceneLayout(width, height / 0.3);
      const tree = scene(width, height / 0.3, { now: new Date(2026, 11, 6, 23) });
      const rendered = nodes(tree);
      assert.equal(opaqueColorAt(tree, 0, 40), "#011627", "wall matches the terminal at the left edge");
      assert.equal(opaqueColorAt(tree, width - 1, 40), "#011627", "wall matches the terminal at the right edge");
      const architecture = rendered.find(node => node.style.id === "workspace-architecture");
      assert.ok(architecture, "continuous sidebar masonry also appears behind the office");
      assert.equal(architecture.style.w, width);
      const floor = rendered.find(node => node.style.id === "office-floor");
      assert.equal(floor.style.w, width, "floor fills the exact viewport width");
      assert.equal(floor.kids[0].style.top, geometry.base - 4, "floor extends behind the feet without moving them");
      assert.equal(floor.kids[0].style.h, height + OFFICE_FLOOR_DEPTH - (geometry.base - 4),
        "floor uses the added viewport space beneath the furniture");
      assert.equal(floor.kids[0].style.bg, "#0b233b", "floor remains a restrained dark blue");
      const shadows = nodes(floor).filter(node => node.style.bg === "#020c1ecc");
      assert.equal(shadows.length, 3);
      assert.ok(shadows.every(node => node.style.top === geometry.base), "contact shadows stay under the feet");
      assert.ok(nodes(floor).some(node => node.style.bg === "#8b74d420"), "restrained purple reflection");
      assert.ok(nodes(floor).every(node => node.motion.length === 0), "floor architecture stays still");
    }
  }
});

test("the office view fills its expanded viewport with floor and a grounded front face", async () => {
  const { OfficeView, sceneLayout, OFFICE_FLOOR_DEPTH } = await officeScene();
  const layout = JSON.parse(await readFile(new URL("../../layouts/night-owl-pixel.json", import.meta.url), "utf8"));
  const blocks = node => [node, ...(node.children ?? []).flatMap(blocks)];
  assert.equal(blocks(layout).find(node => node.id === "office").size.px, 190 + OFFICE_FLOOR_DEPTH);
  for (const width of [300, 365, 480]) {
    const view = new OfficeView();
    view.init({}, {});
    view.size = { width, height: 190 + OFFICE_FLOOR_DEPTH };
    const tree = view.render({});
    const rendered = nodes(tree);
    const geometry = sceneLayout(width, 190 / 0.3);
    const floor = rendered.find(node => node.style.id === "office-floor");
    assert.equal(floor.style.h, 190 + OFFICE_FLOOR_DEPTH, "floor reaches the exact bottom of its expanded viewport");
    assert.equal(floor.kids[0].style.top, geometry.base - 4);
    assert.equal(floor.kids[0].style.h, 190 + OFFICE_FLOOR_DEPTH - (geometry.base - 4));
    const front = rendered.find(node => node.style.id === "office-floor-front");
    assert.ok(front.style.h > 0, "floor has a visible front face");
    assert.equal(front.style.top + front.style.h, floor.style.h, "front face reaches the viewport bottom");
  }
});

// Follow native child paint order and clipping. Ignore translucent decoration
// when asking which opaque surface is visible; a filled frame must fail here.
function opaqueColorAt(node, x, y) {
  if (typeof node !== "object" || node === null) return undefined;
  const s = node.style;
  x -= s.left ?? 0;
  y -= s.top ?? 0;
  if (s.overflow_hidden && (x < 0 || y < 0 || x >= s.w || y >= s.h)) return undefined;
  let color = /^#[\da-f]{6}$/i.test(s.bg) && x >= 0 && y >= 0 && x < s.w && y < s.h ? s.bg : undefined;
  for (const child of node.kids) color = opaqueColorAt(child, x, y) ?? color;
  return color;
}

test("local time changes visible sky and moon position without obscuring the panorama", async () => {
  const { scene, sceneLayout, phaseOf } = await officeScene();
  for (const [hour, phase, sky] of [
    [6, "dawn", "#315b7b"], [12, "day", "#0758b7"],
    [19, "dusk", "#10273d"], [23, "night", "#01152d"],
  ]) {
    const now = new Date(2026, 11, 6, hour);
    const tree = scene(365, 190 / 0.3, { now });
    assert.equal(phaseOf(now).name, phase);
    assert.equal(opaqueColorAt(tree, 12, 10), "#011627", "wall matches the terminal at every hour");
    for (const window of sceneLayout(365, 190 / 0.3).wins) {
      assert.equal(opaqueColorAt(tree, window.x + 8, window.y + 5), sky, `${phase}: sky remains visible after frames`);
    }
  }
  const moonAt = hour => nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, hour) }))
    .filter(node => node.style.bg === "#f7e9a0").map(node => [node.style.left, node.style.top, node.style.w]);
  assert.ok(moonAt(22).length > 0, "night sky contains a visible moon");
  assert.notDeepEqual(moonAt(22), moonAt(23), "moon moves with the local clock within the night phase");
});

test("the panorama is one uninterrupted opening with twelve stable workspace buildings and no analog clock", async () => {
  const { scene, sceneLayout } = await officeScene();
  for (const width of [220, 365, 600]) {
    const layout = sceneLayout(width, 190 / 0.3);
    assert.equal(layout.wins.length, 1);
    assert.equal(layout.buildings.length, 12);
    const tree = scene(width, 190 / 0.3, { now: new Date(2026, 11, 6, 3) });
    const rendered = nodes(tree);
    assert.equal(rendered.filter(node => String(node.style.id).startsWith("office-window-") &&
      node.style.overflow_hidden).length, 1);
    assert.ok(!rendered.some(node => node.style.bg === "#d8dcee"), "clock face is removed");
    const frame = rendered.find(node => node.style.id === "office-panorama-frame");
    assert.ok(frame, "frame is identifiable separately from clipped outdoor scenery");
    const window = layout.wins[0];
    for (const rect of nodes(frame).filter(node => node.style.bg)) {
      const s = rect.style;
      assert.ok(s.left + s.w <= window.x + 1 || s.left >= window.x + window.w - 1 ||
        s.top + s.h <= window.y + 1 || s.top >= window.y + window.h - 1,
      "no internal vertical or horizontal mullion crosses the glass");
    }
  }
});

test("office load activates server LEDs while the code monitor remains animated", async () => {
  const { scene, sceneLayout } = await officeScene();
  const geometry = sceneLayout(365, 190 / 0.3);
  const render = load => nodes(scene(365, 190 / 0.3, { load }));
  const busyLeds = rendered => rendered.filter(node => node.style.left === geometry.rackX + 5 &&
    node.style.w === 3 && node.style.h === 3 && node.motion.some(m => m.property === "opacity" && m.period < 500));
  assert.equal(busyLeds(render(0)).length, 0);
  const busy = render(2);
  assert.equal(busyLeds(busy).length, 2, "two active jobs light two rack units");
  assert.ok(busy.some(node => node.style.left > geometry.rackX + geometry.rackCab &&
    node.style.w === 2 && node.style.h === 2 && node.style.bg === "#d6deeb" &&
    node.motion.some(m => m.property === "opacity")), "monitor retains its blinking code cursor");
});

test("music adds animated notes above the server rack only while playing", async () => {
  const { scene, sceneLayout } = await officeScene();
  const geometry = sceneLayout(365, 190 / 0.3);
  const notes = music => nodes(scene(365, 190 / 0.3, { music })).filter(node =>
    node.style.left >= geometry.rackX && node.style.left < geometry.rackX + geometry.rackCab &&
    node.style.top < geometry.rackTop && node.motion.some(m => m.property === "opacity"));
  assert.equal(notes(false).length, 0);
  assert.ok(notes(true).length > 0);
});

test("water cooler bubbles animate within a local jug-sized lane after resizing", async () => {
  const { scene, sceneLayout } = await officeScene();
  for (const width of [220, 365, 600]) {
    const geometry = sceneLayout(width, 190 / 0.3);
    const rendered = nodes(scene(width, 190 / 0.3));
    const lane = rendered.find(node => node.style.left === geometry.cooler.x + 10 &&
      node.kids.some(child => child.motion.some(m => m.property === "top")));
    assert.ok(lane, "cooler retains its independently positioned bubble");
    const bubble = lane.kids.find(child => child.motion.some(m => m.property === "top"));
    const motion = bubble.motion.find(m => m.property === "top");
    assert.ok(motion.to >= 0 && motion.from + bubble.style.h <= lane.style.h,
      "bubble stays inside the jug rather than travelling across the office");
  }
});

test("outdoor layers are clipped and every building stays aligned with its click geometry at all widths and phases", async () => {
  const { scene, sceneLayout } = await officeScene();
  for (const width of [220, 365, 600]) {
    const geometry = sceneLayout(width, 190 / 0.3);
    for (const hour of [6, 12, 19, 23]) {
      const rendered = nodes(scene(width, 190 / 0.3, { now: new Date(2026, 11, 6, hour) }));
      for (const window of geometry.wins) {
        const viewport = rendered.find(node => node.style.id === `office-window-${window.seed}`);
        assert.deepEqual([viewport.style.left, viewport.style.top, viewport.style.w, viewport.style.h, viewport.style.overflow_hidden],
          [window.x, window.y, window.w, window.h, true]);
        assert.equal(viewport.motion.length, 0, "window geometry never animates");
        for (const [index, building] of geometry.buildings.entries()) {
          if (building.seed !== window.seed) continue;
          const tower = nodes(viewport).find(node => node.style.id === `office-building-${index}`);
          assert.deepEqual([tower.style.left + window.x, tower.style.top + window.y, tower.style.w, tower.style.h],
            [building.x, building.y, building.w, building.h]);
          assert.equal(tower.motion.length, 0, "building architecture never animates");
        }
      }
      for (const node of rendered) {
        for (const field of ["w", "h"]) {
          if (typeof node.style[field] === "number") assert.ok(node.style[field] >= 0, `${field} is nonnegative`);
        }
      }
      assert.ok(rendered.length < 5500, `bounded native element count: ${rendered.length}`);
    }
  }
});

test("building status colors survive without faint glass overlays and excessive star animations", async () => {
  const { scene } = await officeScene();
  const rendered = nodes(scene(365, 190 / 0.3, {
    now: new Date(2026, 11, 6, 23),
    spaces: [{ status: "blocked", active: true }, { status: "done" }],
  }));
  const building = rendered.find(node => node.style.id === "office-building-0");
  assert.ok(nodes(building).some(node => node.style.bg === "#ff5370" && node.motion.some(motion => motion.property === "opacity")));
  assert.ok(nodes(building).some(node => node.style.bg === "#82aaff"));
  assert.ok(nodes(rendered.find(node => node.style.id === "office-building-1")).some(node => node.style.bg === "#addb67"));
  assert.ok(!rendered.some(node => String(node.style.id).startsWith("office-glass-")),
    "barely visible reflection strips no longer allocate elements or animate");
  const window = rendered.find(node => node.style.id === "office-window-1");
  assert.equal(window.kids.filter(node => node.style.w === 1 && node.style.h === 1 &&
    node.motion.length > 0).length, 4, "only four stars twinkle; the remaining stars stay visible and static");
  assert.ok(rendered.length < 1700, "normal-width night scene stays below the previous 2212-element cost");
  const source = await readFile(new URL("./scene.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setInterval|setTimeout|requestAnimationFrame|<canvas/i);
});

test("city windows stay readable, recessed and separated across sidebar widths", async () => {
  const { scene } = await officeScene();
  for (const width of [220, 351, 365, 600]) {
    const rendered = nodes(scene(width, 190 / 0.3, { now: new Date(2026, 11, 6, 3, 30) }));
    const panels = rendered.filter(node => String(node.style.id).startsWith("office-city-light-"));
    if (width >= 351) {
      assert.ok(panels.every(node => node.style.w >= 2), "normal-width windows remain panes, not pinstripes");
    }
    assert.ok(rendered.some(node => node.style.bg === "#ffdf59"), "night windows retain warm inset cores");
    for (let index = 0; index < 12; index++) {
      const panes = rendered.filter(node => String(node.style.id).startsWith(`office-city-light-${index}-`));
      const columns = new Map(), floors = new Map();
      for (const pane of panes) {
        const [, column, floor] = /-(\d+)-(\d+)$/.exec(pane.style.id);
        if (!columns.has(column)) columns.set(column, []);
        if (!floors.has(floor)) floors.set(floor, []);
        columns.get(column).push(pane.style);
        floors.get(floor).push(pane.style);
        const recess = rendered.find(node => node.style.id === `office-city-recess-${index}-${column}-${floor}`);
        assert.equal(recess.style.left, pane.style.left - 1, "dark side reveal");
        assert.equal(recess.style.top, pane.style.top - 1, "dark lintel");
        assert.equal(recess.style.h, pane.style.h + 2, "dark sill below the glass");
        assert.notEqual(recess.style.bg, pane.style.bg, "recess remains distinct from the pane");
      }
      for (const floor of floors.values()) {
        floor.sort((a, b) => a.left - b.left);
        for (let i = 1; i < floor.length; i++) {
          assert.ok(floor[i].left - (floor[i - 1].left + floor[i - 1].w) >= 2,
            `${width}px tower ${index}: at least two dark pixels between columns`);
        }
      }
      for (const column of columns.values()) {
        column.sort((a, b) => a.top - b.top);
        for (let i = 1; i < column.length; i++) {
          assert.ok(column[i].top - (column[i - 1].top + column[i - 1].h) >= 3,
            `${width}px tower ${index}: at least three dark pixels between floors`);
        }
      }
    }
  }
});

test("the sun and its glow sit behind distant and foreground buildings throughout the day", async () => {
  const { scene } = await officeScene();
  for (const [hour, minute, distantColor] of [
    [5, 0, "#82999b"], [6, 0, "#82999b"],
    [7, 30, "#6e9ecb"], [12, 0, "#6e9ecb"], [15, 0, "#6e9ecb"],
    [17, 30, "#777a72"], [19, 0, "#777a72"], [20, 29, "#777a72"],
  ]) {
    const rendered = nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 11, hour, minute) }));
    const window = rendered.find(node => node.style.id === "office-window-1");
    const lastSun = window.kids.findLastIndex(node => ["#ffe68e", "#ffc76b", "#ffd18d18", "#ffd18d22", "#fff0a505", "#fff0a508"].includes(node.style.bg));
    const distant = window.kids.findIndex(node => node.style.bg === distantColor);
    const foreground = window.kids.findIndex(node => node.style.id?.startsWith("office-building-"));
    assert.ok(lastSun >= 0, `${hour}:${minute}: sun is present`);
    assert.ok(distant > lastSun, `${hour}:${minute}: distant skyline covers the sun and glow`);
    assert.ok(foreground > distant, `${hour}:${minute}: foreground remains in front`);
  }
});

test("sculpted clouds keep the wall blue while outdoor clouds receive time-of-day lighting", async () => {
  const { scene } = await officeScene();
  const rendered = nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, 12) }));
  const wall = rendered.find(node => node.style.id === "office-wall-cloud");
  const bank = rendered.find(node => node.style.id === "office-cloud-motion-0-0");
  const wisp = rendered.find(node => node.style.id === "office-cloud-motion-0-1");
  assert.ok(wall.style.w / wall.style.h > 2.5, "wall cloud retains the reference's wide, low silhouette");
  assert.ok(bank.style.w / bank.style.h > 2.5, "left cloud has the reference's broad sculpted silhouette");
  assert.ok(wisp.style.w / wisp.style.h > 2.5 && wisp.style.w < bank.style.w,
    "right cloud is smaller and clipped by the continuous opening");
  assert.equal(opaqueColorAt(wall, wall.style.left + Math.floor(wall.style.w * 0.85),
    wall.style.top + Math.floor(wall.style.h * 0.70)), "#203c80", "lower right body is shaded blue, not transparent or wall-colored");
  assert.equal(wall.motion.length, 0, "wall ornament does not drift");
  for (const cloud of [bank, wisp]) {
    assert.ok(cloud.motion.some(motion => motion.property === "left" && motion.from === 0 &&
      motion.to === 14 && motion.period >= 22000 && motion.period <= 36000));
    for (const rect of nodes(cloud).slice(1)) {
      for (const field of ["left", "top", "w", "h"]) assert.ok(Number.isInteger(rect.style[field]), "cloud edges stay on whole pixels");
    }
  }
  const dawnScene = nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, 6) }));
  const dawn = dawnScene.find(node => node.style.id === "office-cloud-motion-0-0");
  const area = color => nodes(dawn).filter(node => node.style.bg && (!color || node.style.bg === color))
    .reduce((total, node) => total + node.style.w * node.style.h, 0);
  assert.ok(area("#f5d5a0") > 0 && area("#f5d5a0") / area() < 0.15,
    "sunrise lights a narrow rim, not the entire cloud face");
  const wallStyle = hour => nodes(nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, hour) }))
    .find(node => node.style.id === "office-wall-cloud")).map(node => node.style);
  assert.deepEqual(wallStyle(6), wallStyle(23), "the wall cloud is blue, not a sunrise cloud");
  assert.deepEqual(wallStyle(19), wallStyle(23), "the wall cloud is blue, not a sunset cloud");
});

test("the navy ticker retains real messages, scrolling, alerts and reported quota data", async () => {
  const { Office } = await officeScene();
  const office = new Office();
  office.render(365, 190 / 0.3);
  office.state.today.shipped = 37;
  office.state.events.push({ who: "A LONG REAL WORKSPACE NAME THAT MUST SCROLL", kind: "shipped", at: Date.now() });
  const rendered = nodes(office.render(365, 190 / 0.3));
  const ticker = rendered.find(node => node.style.id === "office-ticker");
  const text = nodes(ticker).find(node => node.style.id === "office-ticker-text");
  assert.ok(ticker.style.tooltip.includes("37 SESSIONS FINISHED (TODAY)"));
  assert.ok(ticker.style.tooltip.includes("A LONG REAL WORKSPACE NAME THAT MUST SCROLL FINISHED (JUST NOW)"));
  assert.equal(text.style.framePeriod, 250);
  assert.ok(new Set(text.style.frames).size > 2, "long actual messages scroll through native frames");
  assert.ok(!nodes(ticker).some(node => node.style.bg === "#14110c"), "brown ticker housing is gone");
  assert.ok(nodes(ticker).some(node => node.style.bg === "#4bea42"));

  const blocked = await officeScene({
    agentList: [{ address: "a", status: "blocked", space_name: "Production" }],
    terminalList: [{ address: "a", state: "live", labels: { "agent.quota": "15" } }],
  });
  const alert = nodes(new blocked.Office().render(365, 190 / 0.3));
  const alertText = alert.find(node => node.style.id === "office-ticker-text");
  assert.ok(alertText.style.frames.some(frame => frame.includes("PRODUCTION")));
  assert.deepEqual(alertText.style.text_color, "#ff5370");
  assert.equal(nodes(alert.find(node => node.style.id === "office-ticker"))
    .filter(node => node.style.bg === "#ffeb95" && node.style.w === 3).length, 1,
    "reported 15% quota lights one of five original gauge segments");
});

test("the editable desk has a thicker top and two stacked drawers", async () => {
  const { scene } = await officeScene();
  const rendered = nodes(scene(365, 190 / 0.3));
  assert.equal(rendered.find(node => node.style.id === "office-desk-top").style.h, 4);
  assert.equal(rendered.find(node => node.style.id === "office-desk-top").style.bg, "#ba7d50", "warm timber top");
  const drawers = rendered.filter(node => String(node.style.id).startsWith("office-desk-drawer-"));
  assert.equal(drawers.length, 2);
  assert.equal(drawers[1].style.top - drawers[0].style.top, 6);
});

test("plant growth and waiting-driven drooping survive the terracotta pot refinement", async () => {
  const { scene } = await officeScene();
  const now = new Date(2026, 11, 6, 3);
  const seedling = nodes(scene(365, 190 / 0.3, { now, shipped: 0 }));
  const grown = nodes(scene(365, 190 / 0.3, { now, shipped: 30 }));
  const drooping = nodes(scene(365, 190 / 0.3, { now, shipped: 30, droop: true }));
  assert.ok(grown.length > seedling.length);
  assert.ok(grown.some(node => node.style.bg === "#3a8247"));
  assert.ok(drooping.some(node => node.style.bg === "#7d8a40"));
  assert.ok(!drooping.some(node => node.style.bg === "#3a8247"));
  assert.ok(grown.some(node => node.style.bg === "#eead53"), "terracotta pot keeps its warm rim");
});

test("clicking the rendered office buildings still selects their real spaces after resizing", async () => {
  const { Office, sceneLayout, commands } = await officeScene();
  const office = new Office();
  for (const width of [220, 365, 600]) {
    const height = 190 / 0.3;
    const hotspots = nodes(office.render(width, height)).filter(node => node.style.cursor_pointer && node.style.id?.startsWith("office-building-"));
    assert.equal(hotspots.length, 2);
    for (const [index, hotspot] of hotspots.entries()) {
      const building = sceneLayout(width, height).buildings[index];
      assert.deepEqual([hotspot.style.left, hotspot.style.top, hotspot.style.w, hotspot.style.h],
        [building.x, building.y - 4, building.w, building.h + 4]);
      hotspot.style.on_click();
    }
  }
  assert.deepEqual(JSON.parse(JSON.stringify(commands)), Array.from({ length: 3 }, () => [
    { command: "space.select", args: { id: "space-a" } },
    { command: "space.select", args: { id: "space-b" } },
  ]).flat());
});

test("Night Owl owns the needs-you color without recoloring the terminal ANSI palette", async () => {
  const palette = JSON.parse(await readFile(new URL("../../themes/night-owl.json", import.meta.url), "utf8"));
  assert.equal(palette.background, "#011627");
  assert.equal(palette.colors.blocked, "#ff5370");
  assert.equal(palette.ansi[1], "#ef5350");
  assert.equal(palette.ansi[11], "#ffeb95");
});
