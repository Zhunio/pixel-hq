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
    return value => { data.style[key] = value ?? true; return node; };
  } });
  return node;
}

async function officeScene() {
  const context = vm.createContext({}), cache = new Map(), commands = [];
  const spaces = [{ id: "space-a", name: "First", status: "working" }, { id: "space-b", name: "Second", status: "blocked" }];
  async function load(url) {
    if (cache.has(url.href)) return cache.get(url.href);
    const module = new vm.SourceTextModule(await readFile(url, "utf8"), { context, identifier: url.href });
    cache.set(url.href, module);
    await module.link((name, parent) => {
      if (name.startsWith(".")) return load(new URL(name, parent.identifier));
      const values = name === "gpui-kit" ? { div: element } : {
        theme: () => ({ blocked: "#ff5370" }), settings: () => ({ font_size: 12 }),
        agents: () => [], terminals: () => [], spaces: () => spaces, shared: () => undefined,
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
  return { ...module.namespace, Office: office.namespace.Office, commands };
}

function nodes(node) {
  return typeof node === "object" && node !== null ? [node, ...node.kids.flatMap(nodes)] : [];
}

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
    [6, "dawn", "#292751"], [12, "day", "#205d9e"],
    [19, "dusk", "#252344"], [23, "night", "#09122c"],
  ]) {
    const now = new Date(2026, 11, 6, hour);
    const tree = scene(365, 190 / 0.3, { now });
    assert.equal(phaseOf(now).name, phase);
    assert.equal(opaqueColorAt(tree, 12, 10), "#101f41", "wall stays navy at every hour");
    for (const window of sceneLayout(365, 190 / 0.3).wins) {
      assert.equal(opaqueColorAt(tree, window.x + 8, window.y + 5), sky, `${phase}: sky remains visible after frames`);
    }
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

test("building beacons retain theme colors and glass uses restrained native animation", async () => {
  const { scene } = await officeScene();
  const rendered = nodes(scene(365, 190 / 0.3, {
    now: new Date(2026, 11, 6, 23),
    spaces: [{ status: "blocked", active: true }, { status: "done" }],
  }));
  const building = rendered.find(node => node.style.id === "office-building-0");
  assert.ok(nodes(building).some(node => node.style.bg === "#ff5370" && node.motion.some(motion => motion.property === "opacity")));
  assert.ok(nodes(building).some(node => node.style.bg === "#82aaff"));
  assert.ok(nodes(rendered.find(node => node.style.id === "office-building-1")).some(node => node.style.bg === "#addb67"));
  assert.equal(rendered.filter(node => String(node.style.id).startsWith("office-glass-") &&
    node.motion.some(motion => motion.property === "opacity" && motion.period >= 11000)).length, 2);
  const source = await readFile(new URL("./scene.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setInterval|setTimeout|requestAnimationFrame|<canvas/i);
});

test("clouds have a broad shaded wall sculpture and distinct window banks, not repeated pointed icons", async () => {
  const { scene } = await officeScene();
  const rendered = nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, 12) }));
  const wall = rendered.find(node => node.style.id === "office-wall-cloud");
  const bank = rendered.find(node => node.style.id === "office-cloud-motion-0-0");
  const wisp = rendered.find(node => node.style.id === "office-cloud-motion-0-1");
  assert.ok(wall.style.w / wall.style.h > 2.5, "wall cloud retains the reference's wide, low silhouette");
  assert.ok(bank.style.w / bank.style.h < 1.6, "left window bank has tall rounded lobes");
  assert.ok(wisp.style.w / wisp.style.h > 1.7, "right window bank is a separate trailing shape");
  assert.equal(opaqueColorAt(wall, wall.style.left + Math.floor(wall.style.w * 0.85),
    wall.style.top + Math.floor(wall.style.h * 0.70)), "#203c80", "lower right body is shaded blue, not transparent or wall-colored");
  assert.equal(wall.motion.length, 0, "wall ornament does not drift");
  for (const cloud of [bank, wisp]) {
    assert.ok(cloud.motion.some(motion => motion.property === "left" && motion.period >= 39000));
    for (const rect of nodes(cloud).slice(1)) {
      for (const field of ["left", "top", "w", "h"]) assert.ok(Number.isInteger(rect.style[field]), "cloud edges stay on whole pixels");
    }
  }
  const dawn = nodes(scene(365, 190 / 0.3, { now: new Date(2026, 11, 6, 6) }))
    .find(node => node.style.id === "office-wall-cloud");
  const area = color => nodes(dawn).filter(node => node.style.bg && (!color || node.style.bg === color))
    .reduce((total, node) => total + node.style.w * node.style.h, 0);
  assert.ok(area("#eda6a2") > 0 && area("#eda6a2") / area() < 0.15,
    "sunrise lights a narrow rim, not the entire cloud face");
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
  assert.equal(palette.colors.blocked, "#ff5370");
  assert.equal(palette.ansi[1], "#ef5350");
  assert.equal(palette.ansi[11], "#ffeb95");
});
