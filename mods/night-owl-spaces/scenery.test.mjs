import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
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

test("office, header, footer and workspace share one wall texture despite Herdr's per-mod import sandbox", async () => {
  const spaces = await scenery(), brand = await scenery("../night-owl-brand/architecture.js");
  const office = await scenery("../night-owl-agents/architecture.js");
  const palette = JSON.parse(await readFile(new URL("../../themes/night-owl.json", import.meta.url), "utf8"));
  for (const height of [46, 62, 188, 530]) {
    for (const module of [spaces, brand, office]) {
      assert.equal(opaqueColorAt(module.workspaceArchitecture(365, height), 0, 0), palette.background,
        "shared wall base matches the terminal theme behind the office, scene, header and footer");
    }
    assert.deepEqual(JSON.parse(JSON.stringify(spaces.workspaceArchitecture(365, height))),
      JSON.parse(JSON.stringify(brand.workspaceArchitecture(365, height))));
    assert.deepEqual(JSON.parse(JSON.stringify(office.workspaceArchitecture(365, height))),
      JSON.parse(JSON.stringify(brand.workspaceArchitecture(365, height))));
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

test("Spaces receives the full height without reserving an empty lower section", async () => {
  const { sceneryLayout } = await scenery();
  for (const width of [220, 300, 365, 480]) {
    for (const height of [240, 360, 700, 1100]) {
      const layout = sceneryLayout(width, height);
      assert.equal(layout.nookHeight, 0);
      assert.equal(layout.workspaceHeight, height);
    }
  }
  assert.equal(sceneryLayout(44, 700, true).nookHeight, 0);
  assert.equal(sceneryLayout(365, 200).nookHeight, 0, "short layouts prioritize navigation");
});

test("retained artwork updates its own dimensions without adding redraw timers", async () => {
  const { WorkspaceArchitecture, DeskNook } = await scenery();
  for (const Class of [WorkspaceArchitecture, DeskNook]) {
    const view = new Class();
    view.init({ width: 365, height: 179 });
    assert.equal(view.render().style.w, 365);
    view.update({ width: 300, height: 147 });
    const tree = view.render();
    assert.equal(tree.style.w, 300);
    assert.equal(tree.style.h, 147);
  }
});

test("lower wall keeps its masonry and trim without the marked living artwork", async () => {
  const { deskNook } = await scenery();
  const tree = deskNook(365, 180), rendered = nodes(tree);
  for (const id of ["nook-character", "nook-character-face", "nook-headphones", "nook-laptop",
    "nook-neon-sign", "nook-train-icon", "nook-fox-portrait", "nook-lamp", "nook-ivy",
    "nook-shelves", "nook-plant", "nook-books", "nook-mug", "nook-desk",
    "nook-desk-underframe", "nook-desk-leg-left", "nook-desk-leg-right"]) {
    assert.ok(!rendered.some(node => node.style.id === id), `${id} is removed`);
  }
  const { workspaceArchitecture } = await scenery();
  assert.deepEqual(JSON.parse(JSON.stringify(tree.kids[0])),
    JSON.parse(JSON.stringify(workspaceArchitecture(365, 180))), "brick wall is unchanged");
  assert.equal(opaqueColorAt(tree, 20, 40), "#011627", "former ivy area reveals the wall");
  assert.equal(opaqueColorAt(tree, 180, 90), "#011627", "former desk area reveals the wall");
  assert.equal(opaqueColorAt(tree, 300, 90), "#011627", "former shelf area reveals the wall");
  assert.equal(opaqueColorAt(tree, 0, 1), "#49416b", "upper trim stays");
  const byId = id => rendered.find(node => node.style.id === id).style;
  assert.ok(byId("nook-masonry-plinth").top < byId("nook-floor").top, "masonry is raised above the floor");
  assert.deepEqual([byId("nook-masonry-plinth").top, byId("nook-floor").top], [164, 172]);
});

test("a taller lower section preserves the wall and bottom-anchored floor", async () => {
  const { deskNook, sceneryLayout } = await scenery();
  assert.equal(sceneryLayout(365, 700).nookHeight, 0);
  const short = nodes(deskNook(365, 132)), tallTree = deskNook(365, 168), tall = nodes(tallTree);
  for (const id of ["nook-masonry-plinth", "nook-floor"]) {
    const before = short.find(node => node.style.id === id).style;
    const after = tall.find(node => node.style.id === id).style;
    assert.deepEqual([after.left, after.w, after.h], [before.left, before.w, before.h], id);
    assert.equal(after.top - before.top, 36, `${id}: extra height is wall above`);
  }
  assert.equal(opaqueColorAt(tallTree, 180, 20), "#011627", "new ceiling area shares the terminal background");
});

test("the continuous architectural wall covers the full width without intercepting navigation", async () => {
  const { workspaceArchitecture } = await scenery();
  for (const width of [220, 365, 480]) {
    const tree = workspaceArchitecture(width, 530), rendered = nodes(tree);
    assert.equal(tree.style.absolute, true, "background takes no flex space");
    assert.equal(tree.style.w, width);
    assert.ok(rendered.length < 530, "full-width masonry uses merged mortar courses");
    const pipes = rendered.filter(node => String(node.style.id).startsWith("workspace-pipe-"));
    assert.equal(pipes.length, 0, "decorative service pipes are removed");
    assert.ok(tree.kids.every(node => ["#011627", "#22436b40", "#1d3b6240"].includes(node.style.bg)),
      "only the wall and mortar remain, without purple shading blocks");
    for (const node of rendered) {
      assert.equal(node.motion.length, 0);
      assert.ok(!Object.keys(node.style).some(key => key.startsWith("on_")));
    }
    const centralDetail = tree.kids.filter(node => node.style.w === 1 &&
      node.style.left > width * 0.32 && node.style.left < width * 0.68);
    assert.ok(centralDetail.length > 20, "the middle has the same brick joints as both sides");
    assert.ok(centralDetail.every(node => node.style.bg === "#1d3b6240"));
    for (const y of [20, 150, 280, 400]) {
      assert.ok(tree.kids.some(node => node.style.h === 1 && node.style.left === 0 && node.style.w === width &&
        node.style.top >= y && node.style.top < y + 26));
    }
  }
});

test("the lower wall scales without artwork animations or navigation handlers", async t => {
  const { deskNook } = await scenery();
  for (const [width, height] of [[220, 101], [300, 138], [365, 168], [480, 190]]) {
    const tree = deskNook(width, height), rendered = nodes(tree);
    assert.equal(tree.style.overflow_hidden, true);
    assert.equal(tree.style.flex_none, true, "nook cannot shrink or scroll away with rows");
    assert.equal(tree.style.w, width);
    assert.equal(tree.style.h, height);
    const floorColor = opaqueColorAt(tree, 0, height - 1);
    for (const x of [Math.floor(width / 2), width - 1]) {
      assert.equal(opaqueColorAt(tree, x, height - 1), floorColor, "floor reaches both sidebar edges");
    }
    assert.equal(opaqueColorAt(tree, width, height - 1), undefined, "art stays clipped to the sidebar");
    const animated = rendered.filter(node => node.motion.length);
    assert.equal(animated.length, 0, "removed artwork leaves no opacity loops");
    assert.ok(rendered.length < 200, "only masonry and trim remain");
    for (const node of rendered) {
      assert.ok(!Object.keys(node.style).some(key => key.startsWith("on_")));
      for (const field of ["w", "h"]) {
        if (typeof node.style[field] === "number") assert.ok(node.style[field] > 0);
      }
    }
    assert.deepEqual(JSON.parse(JSON.stringify(tree)), JSON.parse(JSON.stringify(deskNook(width, height))),
      "geometry and colors are deterministic across renders");
    t.diagnostic(`${width}px desk nook: ${rendered.length} native elements, ${animated.length} animated`);
  }
  const source = await readFile(new URL("./scenery.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setInterval|setTimeout|timer\.|requestAnimationFrame|canvas|\.png|\.gif/i);
});
