import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

function element() {
  const data = { kids: [], styles: {} };
  let node;
  node = new Proxy(data, { get(target, key) {
    if (key in target) return target[key];
    if (key === "child") return child => { target.kids.push(child); return node; };
    if (key === "children") return children => { target.kids.push(...children); return node; };
    if (key === "when") return (condition, apply) => { if (condition) apply(node); return node; };
    return (...args) => { target.styles[key] = args; return node; };
  } });
  return node;
}
const nodes = node => [node, ...(node?.kids ?? []).flatMap(nodes)];

test("pane border starts 5px higher while title and terminal positions retain their approved spacing", async () => {
  const layout = JSON.parse(await readFile(new URL("../../layouts/night-owl-pixel.json", import.meta.url), "utf8"));
  const workspace = layout.children.find(node => node.id === "work");
  const tabs = workspace.children.find(node => node.id === "tabs");
  const main = workspace.children.find(node => node.id === "work-body")
    .children.find(node => node.id === "sheet").children.find(node => node.id === "main");
  assert.equal(tabs.size.px, 41, "pane frame begins 5px above its former 46px start");
  assert.equal(main.content.pane.header.height, 31, "header absorbs the same 5px");
  assert.equal(tabs.size.px + 5, 46, "5px pane-title inset preserves the title's absolute position");
  assert.equal(tabs.size.px + main.content.pane.header.height, 72,
    "terminal still begins at the same 46 + 26px vertical position");
  assert.equal(main.content.pane.border.width, 0);
  assert.deepEqual(layout.terminal_padding, [10, 0]);
});

test("PIXEL HQ leaves terminal font size to the user's Settings preference", async () => {
  const layout = JSON.parse(await readFile(new URL("../../layouts/night-owl-pixel.json", import.meta.url), "utf8"));
  assert.equal(Object.hasOwn(layout, "font_size"), false);
  assert.equal(layout.font, "VictorMono Nerd Font");
});

async function renderTabs(width, { pane, named = true, status, fontSettings = { font_size: 12 } } = {}) {
  const title = "Pixel HQ color consistency audit with a long descriptive title";
  const context = vm.createContext({ localStorage: { getItem: () => null } });
  const host = {
    spaces: () => [{ id: "space", active: true, tabs: [
      { id: "current", name: title, named, active: true, status },
      { id: "other", name: title, named: true, active: false },
    ] }],
    panes: () => pane ? [pane] : [], agents: () => [], checking: () => true, run() {}, openOverlay() {}, closeOverlay() {},
    theme: () => ({}), window: () => ({ platform: "macos" }),
    shared: () => null, setShared() {}, settings: () => ({ zoom: 1, ...fontSettings }),
    layout: () => ({ children: [{ id: "sidebar", size: { px: 268 } }] }),
    layoutOptions: () => ({}), nextCommand: () => new Promise(() => {}),
  };
  const cache = new Map();
  async function load(url) {
    if (cache.has(url.href)) return cache.get(url.href);
    const module = new vm.SourceTextModule(await readFile(url, "utf8"), { context, identifier: url.href });
    cache.set(url.href, module);
    await module.link((name, parent) => {
      if (name.startsWith(".")) return load(new URL(name, parent.identifier));
      const values = name === "herdr" ? host : name === "gpui-kit"
        ? { View: class {}, div: element, svg: element, image: element }
        : { h_flex: element, Button: { new: element }, Scrollbar: { horizontal: element },
          ScrollHandle: { new: () => ({ scroll_to_item() {} }) } };
      return new vm.SyntheticModule(Object.keys(values), function() {
        for (const [key, value] of Object.entries(values)) this.setExport(key, value);
      }, { context });
    });
    return module;
  }
  const module = await load(new URL("./main.js", import.meta.url));
  await module.evaluate();
  const view = new module.namespace.default();
  view.init({}, {});
  view.rowWidth = width;
  return { tree: view.render({}), title, render: () => view.render({}) };
}

test("tabs compensate for the shorter host block so their visible center does not move", async () => {
  const { tree } = await renderTabs(1600);
  assert.deepEqual(tree.styles.top, [-0.5]);
  assert.equal(41 / 2 + tree.styles.top[0], 46 / 2 - 3);
  assert.deepEqual(tree.styles.size_full, []);
});

test("long active and inactive tab titles have no fixed 170px cutoff", async () => {
  const { tree, title } = await renderTabs(1600);
  const labels = nodes(tree).filter(node => node?.kids?.includes(title));
  assert.equal(labels.length, 2);
  for (const label of labels) assert.equal(label.styles.max_w, undefined);
});

test("tab bar hides Files and Changes buttons at wide and narrow widths", async () => {
  for (const width of [1600, 360]) {
    const { tree } = await renderTabs(width);
    const rendered = nodes(tree);
    assert.ok(!rendered.some(node => ["panel-files", "panel-changes"].includes(node?.styles?.id?.[0])));
    assert.ok(!rendered.some(node => node === "Files" || node === "Changes"));
    assert.ok(rendered.some(node => node?.styles?.id?.[0] === "tab-new"));
  }
});

test("the active tab still fits the available bar and the strip can scroll", async () => {
  const { tree } = await renderTabs(360);
  const rendered = nodes(tree);
  const active = rendered.find(node => node?.styles?.id?.[0] === "tab-current");
  assert.ok(active.styles.max_w[0] > 0 && active.styles.max_w[0] < 360);
  const strip = rendered.find(node => node?.styles?.id?.[0] === "tab-scroll");
  assert.deepEqual(strip.styles.overflow_x_scroll, []);
});

test("only the active tab gets the thicker rounded blue border", async () => {
  const { tree } = await renderTabs(1600);
  const rendered = nodes(tree);
  const active = rendered.find(node => node?.styles?.id?.[0] === "tab-current");
  const inactive = rendered.find(node => node?.styles?.id?.[0] === "tab-other");
  assert.deepEqual(active.styles.border_2, []);
  assert.equal(active.styles.border_color[0], "#82aaff");
  assert.equal(active.styles.rounded[0], 6);
  assert.deepEqual(inactive.styles.border_1, []);
  assert.equal(inactive.styles.border_2, undefined);
  assert.equal(inactive.styles.border_color[0], "#25465b");
});

test("tab labels keep the 11px appearance at every terminal font size", async () => {
  const fontSettings = { font_size: 12 };
  const { render } = await renderTabs(1600, { fontSettings });
  for (const [size, expected] of [[12, 12.5], [18, 12.5], [8, 12.5]]) {
    fontSettings.font_size = size;
    const tab = nodes(render()).find(node => node?.styles?.id?.[0] === "tab-current");
    assert.equal(tab.styles.text_size[0], expected * 11 / 12);
  }
});

const shell = {
  pane: "shell", tab: "current", cwd: "/Users/zhunio/Development/pixel-hq",
  branch: "main", program: { name: "zsh", shell: true, agent: false },
};

test("an unnamed shell tab keeps its shell label rather than showing pane context", async () => {
  const { tree } = await renderTabs(1600, { pane: shell, named: false });
  const rendered = nodes(tree);
  assert.ok(rendered.some(node => node?.kids?.includes("zsh")));
  assert.equal(rendered.some(node => node?.styles?.id?.[0] === "shell-context-shell"), false);
  const tab = rendered.find(node => node?.styles?.id?.[0] === "tab-current");
  assert.equal(tab.styles.tooltip[0], "zsh");
});

test("a standalone terminal tab does not animate based on its foreground program", async () => {
  const pane = { ...shell, terminal: "shell-terminal" };
  const { render } = await renderTabs(1600, { pane });
  const animates = () => nodes(render()).some(node => node?.styles?.frames);

  assert.equal(animates(), false);
  pane.program = { name: "sleep", shell: false, agent: false };
  assert.equal(animates(), false);
  pane.program = { key: "nvim", name: "Neovim" };
  assert.equal(animates(), false);
});

test("a tab still animates when Herdr reports that it is working", async () => {
  const { tree } = await renderTabs(1600, { status: "working" });
  assert.ok(nodes(tree).some(node => node?.styles?.frames));
});

test("custom shell names and agent titles keep their existing tab labels", async () => {
  const custom = await renderTabs(1600, { pane: shell });
  const agent = await renderTabs(1600, {
    pane: { ...shell, title: "Review tab styling", program: { name: "OpenCode", agent: true } },
    named: false,
  });
  assert.equal(nodes(custom.tree).some(node => node?.styles?.id?.[0] === "shell-context-shell"), false);
  assert.ok(nodes(custom.tree).some(node => node?.kids?.includes(custom.title)));
  assert.ok(nodes(agent.tree).some(node => node?.kids?.includes("Review tab styling")));
  assert.equal(nodes(agent.tree).some(node => node?.styles?.id?.[0] === "shell-context-shell"), false);
});

test("OpenCode tabs show the session name without the terminal prefix", async () => {
  const { tree } = await renderTabs(1600, {
    pane: { ...shell, title: "⏳ OC | Fix login", program: { key: "opencode", name: "OpenCode", agent: true } },
    named: false,
  });
  const tab = nodes(tree).find(node => node?.styles?.id?.[0] === "tab-current");
  assert.ok(nodes(tab).some(node => node?.kids?.includes("Fix login")));
  assert.equal(tab.styles.tooltip[0], "Fix login");
});

test("other agents keep an OC prefix in their terminal title", async () => {
  const { tree } = await renderTabs(1600, {
    pane: { ...shell, title: "OC | Fix login", program: { key: "claude", name: "Claude", agent: true } },
    named: false,
  });
  const tab = nodes(tree).find(node => node?.styles?.id?.[0] === "tab-current");
  assert.ok(nodes(tab).some(node => node?.kids?.includes("OC | Fix login")));
});

test("manually named OpenCode tabs retain their custom name", async () => {
  const { tree, title } = await renderTabs(1600, {
    pane: { ...shell, title: "OC | Fix login", program: { key: "opencode", name: "OpenCode", agent: true } },
  });
  const tab = nodes(tree).find(node => node?.styles?.id?.[0] === "tab-current");
  assert.ok(nodes(tab).some(node => node?.kids?.includes(title)));
});
