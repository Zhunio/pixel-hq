import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import vm from "node:vm";

function element() {
  const data = { style: {}, kids: [], motion: [] };
  const node = new Proxy(data, { get(target, key) {
    if (key in target) return target[key];
    if (key === "child") return child => { target.kids.push(child); return node; };
    if (key === "children") return children => { target.kids.push(...children); return node; };
    if (key === "loop") return (property, options) => { target.motion.push({ property, ...options }); return node; };
    return value => { target.style[key] = value ?? true; return node; };
  } });
  return node;
}

async function scenery(file = "./scenery.js") {
  const context = vm.createContext({});
  const module = new vm.SourceTextModule(await readFile(new URL(file, import.meta.url), "utf8"), { context });
  await module.link(() => new vm.SyntheticModule(["div", "View"], function() {
    this.setExport("div", element);
    this.setExport("View", class {});
  }, { context }));
  await module.evaluate();
  return module.namespace;
}

function nodes(node) {
  return [node, ...node.kids.flatMap(nodes)];
}

function opaqueColorAt(node, x, y) {
  const style = node.style;
  x -= style.left ?? 0;
  y -= style.top ?? 0;
  if (style.overflow_hidden && (x < 0 || y < 0 || x >= style.w || y >= style.h)) return undefined;
  let color = /^#[\da-f]{6}$/i.test(style.bg) && x >= 0 && y >= 0 && x < style.w && y < style.h
    ? style.bg : undefined;
  for (const child of node.kids) color = opaqueColorAt(child, x, y) ?? color;
  return color;
}

test("office foreground, geometry and live options stay unchanged apart from the requested wall integration", async () => {
  const source = await Promise.all(["scene.js", "main.js", "office.js"].map(name =>
    readFile(new URL(`../night-owl-agents/${name}`, import.meta.url), "utf8")));
  source[0] = source[0]
    .replace(/^import \{ workspaceArchitecture \} from "\.\/architecture.js";\n/m, "")
    .replace(/function pixelOfficeWall[\s\S]*?(?=  \/\/ The sole outdoor-shaped)/, "");
  assert.equal(createHash("sha256").update(source.join("")).digest("hex"),
    "824510fc47e04bbca67bd7d7bddc404a7af1edef47ab2974e48dbbfcafcf615e");
});

test("office, header, footer and workspace share one wall texture despite Herdr's per-mod import sandbox", async () => {
  const spaces = await scenery(), brand = await scenery("../night-owl-brand/architecture.js");
  const office = await scenery("../night-owl-agents/architecture.js");
  for (const height of [46, 62, 188, 530]) {
    assert.deepEqual(JSON.parse(JSON.stringify(spaces.workspaceArchitecture(365, height))),
      JSON.parse(JSON.stringify(brand.workspaceArchitecture(365, height))));
    assert.deepEqual(JSON.parse(JSON.stringify(spaces.workspaceArchitecture(365, height))),
      JSON.parse(JSON.stringify(office.workspaceArchitecture(365, height))));
  }
  const opening = { x: 24, y: 20, w: 220, h: 116 };
  const optimized = office.workspaceArchitecture(365, 188, opening);
  assert.ok(nodes(optimized).length < nodes(office.workspaceArchitecture(365, 188)).length,
    "hidden mortar joints behind the opaque panoramic opening are not allocated");
  assert.deepEqual(JSON.parse(JSON.stringify(optimized)),
    JSON.parse(JSON.stringify(spaces.workspaceArchitecture(365, 188, opening))));
  assert.deepEqual(JSON.parse(JSON.stringify(optimized)),
    JSON.parse(JSON.stringify(brand.workspaceArchitecture(365, 188, opening))));
});

test("subway space is proportional, bottom anchored and leaves most height for navigation", async () => {
  const { sceneryLayout } = await scenery();
  for (const width of [220, 300, 365, 480]) {
    for (const height of [240, 360, 700, 1100]) {
      const layout = sceneryLayout(width, height);
      assert.ok(layout.stationHeight <= height * 0.30 + 1);
      assert.equal(layout.workspaceHeight + layout.stationHeight, height);
      assert.ok(layout.workspaceHeight >= 168, "navigation keeps a useful independent scroll viewport");
    }
  }
  assert.equal(sceneryLayout(44, 700, true).stationHeight, 0);
  assert.equal(sceneryLayout(365, 200).stationHeight, 0, "very short layouts prioritize navigation");
});

test("retained artwork updates its own dimensions without adding redraw timers", async () => {
  const { WorkspaceArchitecture, SubwayStation } = await scenery();
  for (const Class of [WorkspaceArchitecture, SubwayStation]) {
    const view = new Class();
    view.init({ width: 365, height: 179 });
    assert.equal(view.render().style.w, 365);
    view.update({ width: 300, height: 147 });
    const tree = view.render();
    assert.equal(tree.style.w, 300);
    assert.equal(tree.style.h, 147);
  }
});

test("train windows and tunnel lights recede together without changing the approved engineer", async () => {
  const { subwayStation } = await scenery();
  for (const [width, height] of [[300, 147], [365, 179], [480, 190]]) {
    const rendered = nodes(subwayStation(width, height));
    const glass = rendered.filter(node => String(node.style.id).startsWith("subway-train-side-glass-"));
    assert.equal(glass.length, 10);
    for (let index = 1; index < glass.length; index++) {
      assert.ok(glass[index].style.left > glass[index - 1].style.left);
      assert.ok(glass[index].style.h >= glass[index - 1].style.h);
    }
    assert.ok(glass[0].style.w < glass.at(-1).style.w && glass[0].style.h < glass.at(-1).style.h,
      "far windows shrink toward the vanishing point");
    const lights = rendered.filter(node => String(node.style.id).startsWith("subway-tunnel-light-"));
    assert.equal(lights.length, 8);
    assert.ok(lights.every(node => node.motion.length === 0), "tunnel lighting is steady");
    assert.ok(!rendered.some(node => ["#14365b", "#24456888"].includes(node.style.bg)),
      "the ceiling remains dark instead of showing structural lines");
    const sleepers = rendered.filter(node => String(node.style.id).startsWith("subway-track-sleeper-"));
    assert.equal(sleepers.length, 3, "only three subdued horizontal sleepers remain");
    assert.ok(sleepers.every(node => node.style.bg === "#101a28"));
    for (const row of [0, 1]) {
      const points = lights.filter(node => node.style.id.startsWith(`subway-tunnel-light-${row}-`));
      assert.equal(points.length, 4);
      for (let index = 1; index < points.length; index++) {
        assert.ok(points[index].style.left > points[index - 1].style.left &&
          points[index].style.top < points[index - 1].style.top, "each light row recedes into the tunnel");
      }
    }
    for (let index = 0; index < 4; index++) {
      const lower = lights.find(node => node.style.id === `subway-tunnel-light-0-${index}`).style;
      const upper = lights.find(node => node.style.id === `subway-tunnel-light-1-${index}`).style;
      assert.equal(upper.left, lower.left);
      assert.ok(Math.abs((lower.top - upper.top) - height / 180 * 8) <= 1,
        "both rows keep a parallel eight-point offset, allowing pixel rounding");
    }
  }
  const source = await readFile(new URL("./scenery.js", import.meta.url), "utf8");
  const engineer = source.match(/function stationEngineer[\s\S]*?(?=\nfunction station(?:Tunnel|Train))/)[0];
  assert.equal(createHash("sha256").update(engineer).digest("hex"),
    "566f6adabe483a5c3e756e8233531cc71eb71a9b953e345573af3dce03835173");
});

test("the long train side is continuous metal, not separate upright wagon blocks", async () => {
  const { subwayStation } = await scenery();
  const tree = subwayStation(365, 180);
  for (const x of [248, 252, 257, 270, 278]) {
    assert.notEqual(opaqueColorAt(tree, x, 124), "#020d20",
      `no exposed tunnel slit interrupts the train body at x=${x}`);
  }
  const doors = nodes(tree).filter(node => String(node.style.id).startsWith("subway-train-side-door-"));
  assert.equal(doors.length, 2, "doors sit inside the continuous side, instead of framing every pane as a wagon");
});

test("platform paving reaches the diagonal track boundary with no yellow stripe or missing floor", async () => {
  const { subwayStation } = await scenery();
  const tree = subwayStation(365, 180);
  assert.equal(opaqueColorAt(tree, 250, 160), "#263b48", "paving fills the formerly dark triangle");
  assert.equal(opaqueColorAt(tree, 286, 160), "#263b48", "paving replaces the former yellow stripe");
  assert.equal(opaqueColorAt(tree, 306, 160), "#020d1c", "track bed stays dark beyond the platform edge");
  assert.ok(!nodes(tree).some(node => node.style.bg === "#e9bd35"), "yellow safety stripe is removed");
});

test("vault curves use smaller static steps and pillars retain their original footprint", async () => {
  const { subwayStation } = await scenery();
  const rendered = nodes(subwayStation(365, 180));
  for (const index of [0, 1]) {
    const curve = rendered.filter(node => new RegExp(`^subway-arch-${index}-\\d+$`).test(node.style.id));
    assert.ok(curve.length >= 10, "curved stonework replaces six coarse stair steps");
    assert.ok(curve.every(node => node.style.h === 4 && node.motion.length === 0));
    for (let row = 1; row < curve.length; row++) {
      assert.equal(curve[row].style.top - curve[row - 1].style.top, 4);
      assert.ok(curve[row].style.left <= curve[row - 1].style.left);
    }
    assert.ok(rendered.some(node => node.style.id === `subway-arch-keystone-${index}`));
    const pillar = rendered.find(node => node.style.id === `subway-pillar-${index}`);
    assert.deepEqual([pillar.style.left, pillar.style.top, pillar.style.w, pillar.style.h],
      [index ? 213 : 23, 73, 19, 86]);
    assert.equal(pillar.motion.length, 0);
  }
  assert.equal(rendered.filter(node => node.motion.length).length, 4, "architecture adds no motion loops");
});

test("the continuous architectural wall covers the full width without intercepting navigation", async () => {
  const { workspaceArchitecture } = await scenery();
  for (const width of [220, 365, 480]) {
    const tree = workspaceArchitecture(width, 530), rendered = nodes(tree);
    assert.equal(tree.style.absolute, true, "background takes no flex space");
    assert.equal(tree.style.w, width);
    assert.ok(rendered.length < 530, "full-width masonry uses merged mortar courses");
    const pipes = rendered.filter(node => String(node.style.id).startsWith("workspace-pipe-"));
    assert.equal(pipes.length, 2);
    assert.ok(pipes.every(node => node.style.w === 8), "service pipes have thicker eight-point bodies");
    for (const node of rendered) {
      assert.equal(node.motion.length, 0);
      assert.ok(!Object.keys(node.style).some(key => key.startsWith("on_")), "decoration never intercepts navigation");
    }
    const centralDetail = tree.kids.filter(node => node.style.w === 1 &&
      node.style.left > width * 0.32 && node.style.left < width * 0.68);
    assert.ok(centralDetail.length > 20, "the middle has the same staggered brick joints as both sides");
    assert.ok(centralDetail.every(node => node.style.bg === "#1d3b6240"));
    for (const y of [20, 150, 280, 400]) {
      assert.ok(tree.kids.some(node => node.style.h === 1 && node.style.left === 0 && node.style.w === width &&
        node.style.top >= y && node.style.top < y + 26), "edge courses continue through the entire wall");
    }
  }
});

test("the native station has its sign, engineer, bench and blue train with only four subtle loops", async t => {
  const { subwayStation } = await scenery();
  for (const [width, height] of [[220, 108], [365, 179], [480, 190]]) {
    const tree = subwayStation(width, height), rendered = nodes(tree);
    assert.equal(tree.style.overflow_hidden, true);
    assert.equal(tree.style.flex_none, true, "station cannot shrink or scroll away with rows");
    for (const id of ["subway-station-sign", "subway-engineer", "subway-bench", "subway-train",
      "subway-engineer-face", "subway-engineer-headphones", "subway-train-cab-vent"]) {
      assert.ok(rendered.some(node => node.style.id === id), id);
    }
    assert.ok(!rendered.some(node => ["#255b3a", "#287642", "#58a04e"].includes(node.style.bg)),
      "station ivy is removed without touching the office plant");
    const animated = rendered.filter(node => node.motion.length);
    assert.equal(animated.length, 4);
    assert.ok(animated.every(node => node.motion.every(motion => motion.property === "opacity" && motion.period >= 6000)));
    assert.ok(rendered.length < 900, "bounded native scene complexity");
    for (const node of rendered) {
      assert.ok(!Object.keys(node.style).some(key => key.startsWith("on_")));
      for (const field of ["w", "h"]) {
        if (typeof node.style[field] === "number") assert.ok(node.style[field] > 0);
      }
    }
    assert.deepEqual(JSON.parse(JSON.stringify(tree)), JSON.parse(JSON.stringify(subwayStation(width, height))),
      "geometry and colors are deterministic across renders");
    t.diagnostic(`${width}px station: ${rendered.length} native elements, ${animated.length} animated`);
  }
  const source = await readFile(new URL("./scenery.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setInterval|setTimeout|timer\.|requestAnimationFrame|canvas|\.png|\.gif/i);
});
