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

test("desk nook is proportional, bottom anchored and leaves most height for navigation", async () => {
  const { sceneryLayout } = await scenery();
  for (const width of [220, 300, 365, 480]) {
    for (const height of [240, 360, 700, 1100]) {
      const layout = sceneryLayout(width, height);
      assert.ok(layout.nookHeight <= height * 0.30 + 1);
      assert.equal(layout.workspaceHeight + layout.nookHeight, height);
      assert.ok(layout.workspaceHeight >= 168, "navigation keeps a useful independent scroll viewport");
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

test("desk nook replaces the subway with the reference's character, neon sign, fox print and desk objects", async () => {
  const { deskNook } = await scenery();
  const rendered = nodes(deskNook(365, 180));
  for (const id of ["nook-character", "nook-character-face", "nook-headphones", "nook-laptop",
    "nook-neon-sign", "nook-train-icon", "nook-fox-portrait", "nook-lamp", "nook-ivy",
    "nook-shelves", "nook-plant", "nook-books", "nook-mug", "nook-desk"]) {
    assert.ok(rendered.some(node => node.style.id === id), id);
  }
  assert.ok(!rendered.some(node => String(node.style.id).includes("subway")));
  assert.ok(!rendered.some(node => node.style.id === "nook-arcade-light"), "latest reference has no arcade cube");
  const desk = rendered.find(node => node.style.id === "nook-desk").style;
  const face = rendered.find(node => node.style.id === "nook-character-face").style;
  const sign = rendered.find(node => node.style.id === "nook-neon-sign").style;
  assert.ok(face.left < desk.left + desk.w / 2 && face.top < desk.top, "character sits on the left behind the desk");
  assert.ok(sign.left > face.left && sign.top < face.top, "neon sign hangs above and right of the character");
});

test("the reference's compact table and character do not stretch in wider sidebars", async () => {
  const { deskNook } = await scenery();
  for (const [width, height] of [[220, 79], [300, 108], [365, 131], [480, 160]]) {
    const rendered = nodes(deskNook(width, height));
    const desk = rendered.find(node => node.style.id === "nook-desk").style;
    const face = rendered.find(node => node.style.id === "nook-character-face").style;
    assert.ok(desk.w <= 217, "table is compact, not stretched to fill the sidebar");
    assert.ok(Math.abs(face.w / 22 - face.h / 26) <= 0.06, "revised taller face proportions survive resizing");
    assert.ok(desk.h <= 8, "tabletop stays bounded");
  }
});

test("the wooden apron sits over a black underframe and legs against a raised masonry base", async () => {
  const { deskNook } = await scenery();
  const tree = deskNook(365, 132), rendered = nodes(tree);
  const byId = id => rendered.find(node => node.style.id === id).style;
  const wood = byId("nook-desk"), frame = byId("nook-desk-underframe");
  assert.ok(wood.h > 0);
  assert.equal(frame.top, wood.top + wood.h, "black slab sits directly below the wood");
  assert.deepEqual([frame.left, frame.w], [wood.left, wood.w], "both slabs span the same table");
  assert.ok(Math.abs(frame.h - wood.h) <= 1,
    "black and wooden slabs retain equal design thickness, allowing pixel rounding");
  assert.equal(frame.bg, "#030b16");
  const rimColor = opaqueColorAt(tree, wood.left, wood.top);
  assert.ok(rimColor, "tabletop is visible inside the viewport");
  for (const fraction of [0.25, 0.5, 0.75, 0.99]) {
    assert.equal(opaqueColorAt(tree, wood.left + Math.floor(wood.w * fraction), wood.top), rimColor,
      "tabletop is continuous without gaps");
  }
  assert.notEqual(opaqueColorAt(tree, 0, wood.top), rimColor, "table is inset from the wall edges");
  const legs = rendered.filter(node => String(node.style.id).startsWith("nook-desk-leg-"));
  assert.equal(legs.length, 4, "two front and two rear legs");
  assert.ok(legs.every(node => node.style.w >= 6), "legs are substantial, not thin strokes");
  for (const id of ["nook-desk-leg-left", "nook-desk-leg-right"]) {
    const leg = byId(id);
    assert.equal(leg.bg, "#040b15");
    assert.equal(leg.top, frame.top + frame.h, "front legs support the frame");
    assert.equal(leg.top + leg.h, tree.style.h, "feet remain grounded");
    assert.equal(opaqueColorAt(tree, leg.left + 2, leg.top + 1), leg.bg, "legs paint in front of the base");
    assert.notEqual(opaqueColorAt(tree, leg.left - 2, leg.top + 1), leg.bg, "base contrasts with the legs");
  }
  assert.ok(byId("nook-masonry-plinth").top < byId("nook-floor").top, "masonry is raised above the floor");
});

test("a taller ceiling adds wall above the scene without stretching the person or furniture", async () => {
  const { deskNook, sceneryLayout } = await scenery();
  assert.equal(sceneryLayout(365, 700).nookHeight, 168);
  const short = nodes(deskNook(365, 132)), tallTree = deskNook(365, 168), tall = nodes(tallTree);
  for (const id of ["nook-character-face", "nook-laptop", "nook-desk", "nook-desk-underframe",
    "nook-desk-leg-left", "nook-desk-leg-right", "nook-plant"]) {
    const before = short.find(node => node.style.id === id).style;
    const after = tall.find(node => node.style.id === id).style;
    assert.deepEqual([after.left, after.w, after.h], [before.left, before.w, before.h], id);
    assert.equal(after.top - before.top, 36, `${id}: extra height is wall above, not stretched pixels`);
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
    assert.equal(pipes.length, 2);
    assert.ok(pipes.every(node => node.style.w === 8));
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

test("the native desk nook scales with fewer than 550 elements and just two small opacity loops", async t => {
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
    assert.deepEqual(animated.map(node => node.style.id), ["nook-laptop-glow", "nook-steam"]);
    assert.ok(animated.every(node => node.motion.every(motion => motion.property === "opacity" && motion.period >= 5000)));
    assert.ok(rendered.length < 550, "extra ceiling masonry stays bounded below the old station's 895 elements");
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
