import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

function element() {
  const data = { children: [] };
  let node;
  node = new Proxy(data, { get(target, key) {
    if (key in target) return target[key];
    if (key === "id") return id => { target.id = id; return node; };
    if (key === "on_click") return click => { target.click = click; return node; };
    if (key === "child") return child => { target.children.push(child); return node; };
    if (key === "children") return children => { target.children.push(...children); return node; };
      if (key === "when") return (condition, apply) => { if (condition) apply(node); return node; };
      if (key === "text_size") return size => { target.textSize = size; return node; };
    return () => node;
  } });
  return node;
}

async function sidebarButton(mode, width = 310, margin = true) {
  const context = vm.createContext({});
  const sidebar = { id: "sidebar", size: { px: width } };
  const root = { children: [sidebar, ...(margin ? [{ id: "sheet-left-margin", hidden: true }] : [])] };
  const stored = new Map(), commands = [];
  const fontSettings = { font_size: 12 };
  let toggle;
  const host = {
    theme: () => ({}), props: () => ({}), window: () => ({ platform: "macos" }),
    updates: () => ({ app: {} }), layout: () => root,
    settings: () => fontSettings,
    layoutOptions: () => ({ sidebar_button: mode }),
    shared: key => key === "layout" ? "night-owl-pixel" : stored.get(key),
    setShared: (key, value) => stored.set(key, value),
    run: (command, args) => {
      commands.push([command, args]);
      if (command === "night-owl-pixel-tabs.sidebar-toggle") return toggle();
      const node = root.children.find(node => node.id === args?.id);
      if (command.startsWith("layout.")) assert.ok(node, `missing layout node: ${args?.id}`);
      if (command === "layout.hide") node.hidden = true;
      if (command === "layout.show") node.hidden = false;
      if (command === "layout.resize") node.size = { px: args.px };
    },
  };
  const cached = new Map();
  async function load(url) {
    if (cached.has(url.href)) return cached.get(url.href);
    const module = new vm.SourceTextModule(await readFile(url, "utf8"), { context, identifier: url.href });
    cached.set(url.href, module);
    await module.link(async (name, parent) => {
      if (name.startsWith(".")) return load(new URL(name, parent.identifier));
      const values = name === "herdr" ? host : name === "gpui-kit"
        ? { View: class {}, div: element, image: element, svg: element }
        : { h_flex: element, v_flex: element };
      return new vm.SyntheticModule(Object.keys(values), function() {
        for (const [key, value] of Object.entries(values)) this.setExport(key, value);
      }, { context });
    });
    return module;
  }
  const sidebarModule = await load(new URL("../night-owl-pixel-tabs/sidebar.js", import.meta.url));
  await sidebarModule.evaluate();
  toggle = sidebarModule.namespace.toggleSidebar;
  const module = await load(new URL("./main.js", import.meta.url));
  await module.evaluate();
  const view = new module.namespace.default();
  function find(node) {
    if (node?.id === "sidebar-toggle") return node;
    return node?.children?.map(find).find(Boolean);
  }
  const button = find(view.render());
  return { click: () => button.click(), sidebar, commands, fontSettings, render: () => view.render() };
}

test("brand title and subtitle scale with the terminal font without changing their proportions", async () => {
  const { render, fontSettings } = await sidebarButton("hide");
  const find = (node, id) => node?.id === id ? node : node?.children?.map(child => find(child, id)).find(Boolean);
  for (const [fontSize, title, subtitle] of [[12, 13, 9.5], [18, 19.5, 14.25], [12, 13, 9.5]]) {
    fontSettings.font_size = fontSize;
    const tree = render();
    assert.equal(find(tree, "night-owl-brand-title").textSize, title * 11 / 12);
    assert.equal(find(tree, "night-owl-brand-subtitle").textSize, subtitle * 11 / 12);
  }
});

test("the sidebar button hides the sidebar when Hide is selected", async () => {
  const { click, sidebar, commands } = await sidebarButton("hide");
  click();
  assert.equal(sidebar.hidden, true);
  assert.ok(commands.some(([command, args]) => command === "layout.show" && args.id === "sheet-left-margin"));
  click();
  assert.equal(sidebar.hidden, false);
  assert.equal(sidebar.size.px, 310);
});

test("the sidebar button folds to rail and restores its width when Fold to rail is selected", async () => {
  const { click, sidebar } = await sidebarButton("rail");
  click();
  assert.equal(sidebar.size.px, 76);
  assert.notEqual(sidebar.hidden, true);
  click();
  assert.equal(sidebar.size.px, 310);
});

test("Hide works without the optional margin node in PIXEL HQ", async () => {
  const { click, sidebar } = await sidebarButton("hide", 310, false);
  click();
  assert.equal(sidebar.hidden, true);
  click();
  assert.equal(sidebar.hidden, false);
  assert.equal(sidebar.size.px, 310);
});
