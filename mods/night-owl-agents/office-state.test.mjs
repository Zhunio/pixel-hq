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

async function officeScene({ agentList = [], terminalList = [] } = {}) {
  const context = vm.createContext({}), cache = new Map(), commands = [];
  const spaces = [{ id: "space-a", name: "First", status: "working" }, { id: "space-b", name: "Second", status: "blocked" }];
  async function load(url) {
    if (cache.has(url.href)) return cache.get(url.href);
    const module = new vm.SourceTextModule(await readFile(url, "utf8"), { context, identifier: url.href });
    cache.set(url.href, module);
    await module.link((name, parent) => {
      if (name.startsWith(".")) return load(new URL(name, parent.identifier));
      const values = name === "gpui-kit" ? { div: element, View: class {} } : {
        theme: () => ({ blocked: "#ff5370" }), settings: () => ({ font_size: 12 }), props: () => ({}),
        layout: () => ({ id: "sidebar", size: { px: 365 } }), checking: () => true,
        window: () => ({ visible: true }),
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
  return { ...module.namespace, Office: office.namespace.Office, OfficeView: main.namespace.default, commands };
}

function nodes(node) {
  return typeof node === "object" && node !== null ? [node, ...node.kids.flatMap(nodes)] : [];
}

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
  assert.equal(blocks(layout).find(node => node.id === "office").size.px, 230 + OFFICE_FLOOR_DEPTH);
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
    [6, "dawn", "#4757b2"], [12, "day", "#0758b7"],
    [19, "dusk", "#1d276d"], [23, "night", "#01152d"],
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

test("the panorama is one uninterrupted opening with twelve stable workspace buildings and no clock", async () => {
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

test("outdoor sculpted clouds retain their drift and time-of-day lighting", async () => {
  const { scene } = await officeScene();
  const rendered = nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, 12) }));
  const bank = rendered.find(node => node.style.id === "office-cloud-motion-0-0");
  const wisp = rendered.find(node => node.style.id === "office-cloud-motion-0-1");
  assert.ok(bank.style.w / bank.style.h > 2.5, "left cloud has the reference's broad sculpted silhouette");
  assert.ok(wisp.style.w / wisp.style.h > 2.5 && wisp.style.w < bank.style.w,
    "right cloud is smaller and clipped by the continuous opening");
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
  assert.ok(area("#ffe09a") > 0 && area("#ffe09a") / area() < 0.15,
    "sunrise lights a narrow rim, not the entire cloud face");
});

test("wall cloud is replaced by time, date, Cuenca weather and four warm ceiling lamps", async () => {
  const { scene, sceneLayout } = await officeScene();
  const now = new Date(2026, 11, 8, 22, 24);
  const rendered = nodes(scene(460, 230 / 0.3, {
    now, weather: { temperature: 16, unit: "°C", label: "Partly cloudy", icon: "☁️", updatedAt: now.getTime() },
  }));
  const find = id => rendered.find(node => node.style.id === id);
  assert.equal(find("office-wall-cloud"), undefined);
  assert.deepEqual(find("office-clock").kids, ["10:24"]);
  assert.deepEqual(find("office-clock-period").kids, ["PM"]);
  const clockRow = find("office-clock-row");
  assert.equal(clockRow.style.items_baseline, true, "time and period share a native text baseline");
  assert.deepEqual(clockRow.kids.map(node => node.style.id), ["office-clock", "office-clock-period"]);
  assert.equal(find("office-clock-period").style.absolute, undefined, "period follows the time, not a separate wall coordinate");
  assert.deepEqual(find("office-clock-date").kids, ["Tue, Dec 8"]);
  assert.deepEqual(find("office-temperature").kids, ["16°C"]);
  assert.deepEqual(find("office-condition").kids, ["Partly cloudy"]);
  assert.deepEqual(find("office-weather-location").kids, ["⌖ Cuenca, Ecuador"]);
  assert.equal(find("office-weather-location").style.text_color, find("office-clock-date").style.text_color,
    "location uses the same muted color as the date");
  assert.match(find("office-time-weather").style.tooltip, /Open-Meteo/);
  const panel = find("office-time-weather").style;
  const geometry = sceneLayout(460, 230 / 0.3);
  assert.ok(panel.left > geometry.wins[0].x + geometry.wins[0].w + 7, "outside the window frame");
  assert.ok(panel.left + panel.w <= 460, "inside the sidebar");
  assert.ok(panel.top + panel.h < geometry.rackTop - 14, "above the server and radio");
  const lamps = rendered.filter(node => String(node.style.id).startsWith("office-ceiling-light-"));
  assert.equal(lamps.length, 4);
  assert.ok(lamps.every(lamp => nodes(lamp).some(node => node.style.bg === "#ffe7a3")));
});

test("weather loading, offline and stale states never invent a temperature", async () => {
  const { scene } = await officeScene();
  const now = new Date(2026, 11, 8, 0, 5);
  const render = opts => nodes(scene(460, 230 / 0.3, { now, ...opts }));
  const find = (tree, id) => tree.find(node => node.style.id === id);
  assert.deepEqual(find(render({}), "office-clock").kids, ["12:05"]);
  assert.deepEqual(find(render({}), "office-temperature").kids, ["—°C"]);
  assert.deepEqual(find(render({ weatherError: true }), "office-condition").kids, ["Offline"]);
  const stale = render({ weatherError: true,
    weather: { temperature: 12, unit: "°C", label: "Rain", icon: "🌧️", updatedAt: now.getTime() - 3600000 } });
  assert.deepEqual(find(stale, "office-temperature").kids, ["12°C"]);
  assert.deepEqual(find(stale, "office-condition").kids, ["~ Rain"]);
  assert.match(find(stale, "office-time-weather").style.tooltip, /Stale/);
});

test("shared rows keep clock/weather and date/condition baselines aligned as values change", async () => {
  const { scene } = await officeScene();
  for (const [hour, temperature, label, location] of [
    [1, 9, "Rain", "Cuenca, Ecuador"],
    [11, -12, "Thunderstorm", "Quito, Ecuador"],
    [22, 100, "Partly cloudy", "A much longer changing location"],
  ]) {
    const now = new Date(2026, 11, 8, hour, 8);
    const rendered = nodes(scene(460, 230 / 0.3, {
      now, location: { name: location },
      weather: { temperature, unit: "°C", label, icon: "🌧️", updatedAt: now.getTime() },
    }));
    const find = id => rendered.find(node => node.style.id === id);
    const panel = find("office-time-weather");
    const iconRow = find("office-weather-icon-row");
    const valueRow = find("office-weather-values-row");
    const detailRow = find("office-weather-details-row");
    assert.deepEqual(panel.kids.map(node => node.style.id), [
      "office-weather-icon-row", "office-weather-values-row", "office-weather-details-row", "office-weather-location",
    ]);
    assert.equal(iconRow.style.w_full, true, "icon row spans both columns");
    assert.equal(iconRow.kids.length, 1);
    assert.equal(iconRow.kids[0].style.id, "office-weather-icon");
    assert.equal(iconRow.kids[0].style.w_full, true, "weather icon centers above the gap between time and temperature");
    assert.equal(valueRow.kids[0].kids[0].style.id, "office-clock-row");
    assert.equal(valueRow.kids[1].kids[0].style.id, "office-temperature");
    assert.equal(detailRow.kids[0].kids[0].style.id, "office-clock-date");
    assert.equal(detailRow.kids[1].kids[0].style.id, "office-condition");
    for (const row of [valueRow, detailRow]) {
      assert.equal(row.kids[0].style.w, panel.style.w / 2);
      assert.equal(row.kids[1].style.w, panel.style.w / 2);
      assert.equal(row.kids[0].style.px, row.kids[1].style.px, "equal cell padding");
    }
    for (const field of ["text_size", "font_weight", "line_height", "font_family", "text_color"]) {
      assert.equal(find("office-clock").style[field], find("office-temperature").style[field], field);
      assert.equal(find("office-clock-date").style[field], find("office-condition").style[field], field);
    }
    assert.equal(find("office-clock").style.font_family, "JetBrains Mono", "monospace digits are tabular");
    assert.ok(find("office-clock-period").style.text_size < find("office-clock").style.text_size);
    assert.equal(find("office-clock-row").style.justify_center, true);
    for (const id of ["office-clock-date", "office-weather-icon", "office-temperature", "office-condition"]) {
      assert.equal(find(id).style.text_center, true, `${id} stays centered`);
    }
    const locationRow = find("office-weather-location").style;
    assert.equal(locationRow.w_full, true);
    assert.equal(locationRow.text_center, true, "icon and location center together as one label");
    assert.equal(panel.style.gap, 4);
    assert.equal(panel.kids.reduce((height, node) => height + node.style.h, 0) + 3 * panel.style.gap, 92,
      "shared row heights and spacing fit the original section");
    assert.equal(panel.style.h, 92, "section height is unchanged");
    assert.ok(!nodes(panel).some(node => node.style.bg || node.style.border_1),
      "no separator, border or added background");
  }
});

test("weather panel stays above the workstation when the office is resized", async () => {
  const { scene, sceneLayout } = await officeScene();
  for (const width of [365, 460, 480]) {
    for (const height of [190, 230]) {
      const rendered = nodes(scene(width, height / 0.3));
      const panel = rendered.find(node => node.style.id === "office-time-weather").style;
      assert.ok(panel.top + panel.h <= sceneLayout(width, height / 0.3).rackTop - 14);
    }
  }
  assert.ok(!nodes(scene(460, 150 / 0.3)).some(node => node.style.id === "office-time-weather"),
    "very short panels prioritize the artwork instead of overlapping furniture");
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
    const hotspots = nodes(office.render(width, height)).filter(node => node.style.cursor_pointer);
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
