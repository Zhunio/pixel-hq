import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { createHash } from "node:crypto";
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
        theme: () => ({ blocked: "#ff5370" }), settings: () => ({ font_size: 12 }),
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

test("each lit tower has one clearly blinking window and warm core, without rooftop additions", async () => {
  const { scene } = await officeScene();
  for (const hour of [6, 12, 18, 23]) {
    const rendered = nodes(scene(365, 660, { now: new Date(2026, 11, 6, hour) }));
    assert.ok(!rendered.some(node => String(node.style.id).startsWith("office-rooftop-beacon-")));
    const beacons = rendered.filter(node => String(node.style.id).startsWith("office-window-blink-"));
    assert.ok(beacons.length <= 12);
    if (hour === 23) assert.deepEqual(beacons.map(node => node.style.id),
      Array.from({ length: 12 }, (_, index) => `office-window-blink-${index}`));
    for (const beacon of beacons) {
      assert.ok(String(beacon.kids[0].style.id).startsWith("office-city-light-"));
      assert.ok(beacon.kids.length >= 1 && beacon.kids.length <= 2,
        "pane and any inset warm core fade together; small windows have no core");
      assert.equal(beacon.motion.length, 1);
      assert.equal(beacon.motion[0].property, "opacity");
      assert.equal(beacon.motion[0].from, 0.2);
      assert.equal(beacon.motion[0].to, 1);
      assert.ok(beacon.motion[0].period >= 2000 && beacon.motion[0].period <= 3600);
    }
  }
});

test("simplified sky retains its checkpoint alongside the panorama, celestial motion and plant", async () => {
  const source = await readFile(new URL("./scene.js", import.meta.url), "utf8");
  const surroundings = [
    source.slice(source.indexOf("export function phaseOf"), source.indexOf("// Hand-placed foreground")),
    source.slice(source.indexOf("const OFFICE_ART"), source.indexOf("function pixelOfficeWall")),
    source.slice(source.indexOf("function pixelOfficeSky"), source.indexOf("  // Two stable depth layers")),
    source.slice(source.indexOf("function pixelOfficeCelestial"), source.indexOf("function pixelOfficeBuilding")),
    source.slice(source.indexOf("function pixelOfficeFinish"), source.indexOf("// opts:")),
    source.slice(source.indexOf("  // The plant"), source.indexOf("  // The tech corner")),
  ].join("\n");
  assert.equal(createHash("sha256").update(surroundings).digest("hex"),
    "2146c39a1b9e05ab1fee8ddd87283b6d9b8537332f2c95bc2375c2a59c192bfa");
});

test("wall shading and a deep floor add dimension without changing workstation geometry", async () => {
  const { scene, sceneLayout, OFFICE_FLOOR_DEPTH } = await officeScene();
  for (const width of [220, 351, 365, 480, 600]) {
    for (const height of [150, 190, 230]) {
      const geometry = sceneLayout(width, height / 0.3);
      const tree = scene(width, height / 0.3, { now: new Date(2026, 11, 6, 23) });
      const rendered = nodes(tree);
      assert.equal(opaqueColorAt(tree, 0, 40), "#071b31", "wall reaches the left edge without a dark gutter");
      assert.equal(opaqueColorAt(tree, width - 1, 40), "#071b31", "wall reaches the right edge without a dark gutter");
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

test("the taller office viewport adds floor space without moving the approved wall or click targets", async () => {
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
    assert.equal(floor.kids[0].style.h, 22, "only two points are added to the previous floor strip");
    const front = rendered.find(node => node.style.id === "office-floor-front");
    assert.equal(front.style.h, 4, "front face has four points of visible thickness");
    assert.equal(front.style.bg, "#081b32", "existing front-band color is preserved without new bevels");
    assert.equal(front.style.top, 194, "surface ends in the same place as before");
    assert.equal(front.style.top + front.style.h, floor.style.h, "front face reaches the viewport bottom");
    for (const [index, building] of geometry.buildings.entries()) {
      const tower = rendered.find(node => node.style.id === `office-building-${index}`);
      assert.equal(tower.style.top + geometry.wins[0].y, building.y, "skyline retains its original placement");
    }
    const clickTargets = rendered.filter(node => node.style.on_click);
    assert.deepEqual(clickTargets.map(node => [node.style.left, node.style.top]),
      Array.from(geometry.buildings.slice(0, 2), building => [building.x, building.y - 4]));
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

test("all four phases show their sky through the finished frames instead of black panes", async () => {
  const { scene, sceneLayout, phaseOf } = await officeScene();
  for (const [hour, phase, sky] of [
    [6, "dawn", "#4757b2"], [12, "day", "#0758b7"],
    [19, "dusk", "#1d276d"], [23, "night", "#01152d"],
  ]) {
    const now = new Date(2026, 11, 6, hour);
    const tree = scene(365, 190 / 0.3, { now });
    assert.equal(phaseOf(now).name, phase);
    assert.equal(opaqueColorAt(tree, 12, 10), "#071b31", "wall shading stays navy at every hour");
    for (const window of sceneLayout(365, 190 / 0.3).wins) {
      assert.equal(opaqueColorAt(tree, window.x + 8, window.y + 5), sky, `${phase}: sky remains visible after frames`);
    }
  }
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

test("protected server, monitor, cooler and their positioning code remain unchanged", async () => {
  const source = await readFile(new URL("./scene.js", import.meta.url), "utf8");
  // These source contracts intentionally pin the protected artwork verbatim,
  // including native animation parameters. Other tests exercise live behavior.
  const parts = {
    server: source.slice(source.indexOf("  // Server rack:"), source.indexOf("  // A little desk")),
    monitor: source.slice(source.indexOf("    // the monitor:"), source.indexOf("    // keyboard, mouse")) +
      source.slice(source.indexOf("  // The monitor shows"), source.indexOf("  return o;\n}")),
    cooler: source.slice(source.indexOf("  // The water cooler"), source.indexOf("  // The plant")),
    geometry: source.split("\n").filter(line => [
      "const o = [], top = 8, rw =", "const mx = x + rw + 6", "const mh = Math.max(24",
      "const my = deskY - 11", "const rackW = Math.max(64", "const rackCab = rackW >= 64",
    ].some(marker => line.includes(marker))).join("\n"),
  };
  const expected = {
    server: "72e46c3ca3f1d64d65a9d660f8f9c66441fcfaf946a868120c8b31b9373656ed",
    monitor: "a7096d53475612115a7747359ea6efbbceb7f9453114be7b8700a87b8c8aac9c",
    cooler: "a54f0b7f8f460e97c7720492f5b7c67217d74a8f65b04d3b51dd430379d6f2f9",
    geometry: "ae288402d9ec059661085a24620e85e1f2b4a29db5c737cb1bbad5141e067051",
  };
  for (const [name, code] of Object.entries(parts)) {
    assert.equal(createHash("sha256").update(code).digest("hex"), expected[name], name);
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

test("the city uses fewer, larger warm light panels than the panoramic checkpoint", async t => {
  const { scene, sceneLayout } = await officeScene();
  for (const [width, previousCount] of [[351, 200], [365, 205]]) {
    const now = new Date(2026, 11, 6, 3, 30);
    const rendered = nodes(scene(width, 190 / 0.3, { now }));
    const panels = rendered.filter(node => String(node.style.id).startsWith("office-city-light-"));
    assert.ok(panels.length < previousCount, `${width}px: fewer foreground panes than the checkpoint`);
    assert.ok(panels.every(node => node.style.w >= 2), "light panels are at least two native pixels wide");
    const mainPanels = panels.filter(node => !String(node.style.id).startsWith("office-city-light-4-"));
    assert.ok(mainPanels.every(node => node.style.h >= 3), "main tower lights are tall panes, not pinpricks");
    assert.ok(panels.some(node => node.style.w === 3 && node.style.h === 6), "prominent towers have tall 3x6 panes");
    assert.ok(rendered.some(node => node.style.bg === "#ffdf59"), "night panes have warm yellow cores");
    assert.ok(panels.some(node => node.style.bg === "#f4a033"), "lit panes have amber surrounds");
    assert.ok(panels.filter(node => node.motion.length).length < 10, "only occasional panes pulse");
    const towers = sceneLayout(width, 190 / 0.3).buildings;
    assert.ok(towers[8].h > towers[3].h && towers[3].h > towers[0].h, "antenna, spire and left tower have distinct heights");
    t.diagnostic(`${width}px foreground panes: ${previousCount} -> ${panels.length}; ${rendered.length} native elements total`);
  }
});

test("facade panes preserve horizontal mullions and dark floor gaps instead of touching", async () => {
  const { scene } = await officeScene();
  for (const width of [220, 351, 365, 600]) {
    const rendered = nodes(scene(width, 190 / 0.3, { now: new Date(2026, 11, 6, 3, 30) }));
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

test("the tall office tower follows the reference's lit/unlit arrangement with inset warm cores", async () => {
  const { scene } = await officeScene();
  const rendered = nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, 3, 30) }));
  const tower = rendered.find(node => node.style.id === "office-building-8");
  const pattern = [];
  for (let row = 0; row < 9; row++) {
    pattern.push(Array.from({ length: 3 }, (_, column) => {
      const pane = nodes(tower).find(node => node.style.id === `office-city-light-8-${column}-${row}`);
      assert.ok(pane, `reference pane ${column},${row} exists`);
      return pane.style.bg === "#f4a033" ? "1" : "0";
    }).join(""));
  }
  assert.deepEqual(pattern, ["111", "001", "110", "011", "101", "110", "101", "000", "111"]);
  assert.ok(nodes(tower).some(node => node.style.bg === "#ffdf59" && node.style.w < 3),
    "lit interiors sit inside the amber well, rather than filling the entire cell");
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
  assert.ok(area("#ffe09a") > 0 && area("#ffe09a") / area() < 0.15,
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
  assert.ok(ticker.style.tooltip.includes("37 SHIPPED TODAY"));
  assert.ok(ticker.style.tooltip.includes("A LONG REAL WORKSPACE NAME THAT MUST SCROLL SHIPPED"));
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
