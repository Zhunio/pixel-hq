import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

// Native elements are mocked; the real picker init, render and event handlers run.
function nativeElement() {
  const node = { nodes: [], events: {} };
  const proxy = new Proxy(node, { get(target, name) {
    if (name in target) return target[name];
    if (name === "when") return (yes, apply) => { if (yes) apply(proxy); return proxy; };
    return (...args) => {
      if (name === "child") target.nodes.push(args[0]);
      if (name === "children") target.nodes.push(...args[0]);
      if (name.startsWith("on_")) target.events[name] = args[0];
      if (name === "id") target.identifier = args[0];
      if (name === "top") target.top = args[0];
      return proxy;
    };
  } });
  return proxy;
}

async function picker() {
  const published = Array.from({ length: 12 }, (_, i) => ({
    kind: i === 1 || i === 2 ? "tab" : "terminal",
    space: i < 6 ? "local" : "remote", machine: i < 6 ? null : "studio",
    tab: `tab-${i}`, pane: i === 1 || i === 2 ? null : `pane-${i}`,
    terminal: `t${i}`, title: i === 11 ? "NY BOL Review" : i === 1 ? "Release shell" : i === 2 ? "Notes" : `Task ${i}`,
    program: i === 1 ? "Shell" : i === 2 ? "Mod" : "OpenCode",
  }));
  const spaces = [
    { id: "local", name: "Home", machine: null, active: true, tabs: published.slice(0, 6).map(s => ({ id: s.tab, active: s.tab === "tab-0" })) },
    { id: "remote", name: "Warehouse", machine: "studio", tabs: published.slice(6).map(s => ({ id: s.tab })) },
  ];
  const panes = published.filter(s => s.kind === "terminal").map(s => ({
    tab: s.tab, pane: s.pane, terminal: s.terminal, focused: s.tab === "tab-0",
  }));
  const commands = [], closed = [], events = {};
  const input = { value: () => input.text ?? "", on: (name, fn) => { events[name] = fn; }, focus() {} };
  const host = {
    shared: key => key === "pixel-hq.sessions.v1" ? published : null, spaces: () => spaces, panes: () => panes, agents: () => [],
    run: (name, args) => commands.push([name, { ...args }]),
    theme: () => ({}), settings: () => ({ zoom: 1 }), props: () => ({ overlay: "test-picker" }),
    closeOverlay: id => closed.push(id),
  };
  const context = vm.createContext({});
  const sources = {
    "gpui-kit": { div: nativeElement, svg: nativeElement },
    "gpui-base": { v_flex: nativeElement, h_flex: nativeElement, InputState: { new: () => input }, Input: { new: nativeElement } },
    herdr: host,
  };
  const module = new vm.SourceTextModule(await readFile(new URL("../night-owl-spaces/session-picker.js", import.meta.url), "utf8"), { context });
  await module.link(name => new vm.SyntheticModule(Object.keys(sources[name]), function() {
    for (const [key, value] of Object.entries(sources[name])) this.setExport(key, value);
  }, { context }));
  await module.evaluate();
  const view = new module.namespace.default();
  const cx = { focus_handle() {}, timer: { after() {} }, notify() {}, stop_propagation() {} };
  const sidebar = {
    card: space => nativeElement().id(`space-room-${space.id}`).child(space.name),
    tabRows: space => new Map(space.tabs.map(tab => [tab.id, { row: nativeElement().child(tab.id) }])),
    agentList: { renderSessionTarget: (_t, session) => [nativeElement().id(`agent-${session.terminal}`).child(session.title)] },
  };
  view.init({ sidebar, numberCloud: value => nativeElement().child(String(value)) }, cx);
  const search = text => { input.text = text; events.change({}, cx); };
  return { view, published, spaces, panes, commands, closed, events, cx, search };
}

test("picker lists all sidebar titles in published order, including shell/mod tabs and the twelfth session", async () => {
  const { view, search } = await picker();
  assert.deepEqual(Array.from(view.rows(), s => s.title),
    ["Task 0", "Release shell", "Notes", "Task 3", "Task 4", "Task 5", "Task 6", "Task 7", "Task 8", "Task 9", "Task 10", "NY BOL Review"]);
  search("ny review");
  assert.deepEqual(Array.from(view.rows(), s => s.title), ["NY BOL Review"]);
  search("studio warehouse");
  assert.equal(view.rows().length, 6);
});

test("picker groups compact session rows under machine and space headings without metro rails", async () => {
  const { view, search } = await picker();
  assert.deepEqual(Array.from(view.entries(view.rows()), entry => entry.kind),
    ["machine", "space", "session", "session", "session", "session", "session", "session",
      "machine", "space", "session", "session", "session", "session", "session", "session"]);
  const flatten = node => [node, ...(node?.nodes ?? []).flatMap(flatten)];
  const nodes = flatten(view.render());
  assert.ok(nodes.some(node => node?.identifier === "space-room-local"));
  assert.ok(!nodes.some(node => typeof node?.identifier === "string" && node.identifier.startsWith("space-active-marker-")));
  assert.equal(view.entries(view.rows()).find(entry => entry.kind === "session").height, 30);
  search("ny review");
  assert.deepEqual(Array.from(view.entries(view.rows()), entry => entry.kind), ["machine", "space", "session"]);
});

test("arrows scroll past ten; Enter focuses the existing remote pane; Escape closes without navigation", async () => {
  const { view, events, commands, closed, cx } = await picker();
  view.listHeight = 300;
  view.render();
  for (let i = 0; i < 11; i++) view.render().events.on_key_down({ key: "down" }, cx);
  view.render();
  assert.equal(view.selection(view.rows()).title, "NY BOL Review");
  assert.equal(view.scroll, 192);
  view.render().events.on_key_down({ key: "up" }, cx);
  assert.equal(view.selection(view.rows()).title, "Task 10");
  view.render().events.on_key_down({ key: "down" }, cx);
  events.submit({}, cx);
  assert.deepEqual(commands, [
    ["space.select", { id: "remote" }], ["tab.select", { id: "tab-11" }], ["pane.focus", { pane: "pane-11" }],
  ]);
  assert.deepEqual(closed, ["test-picker"]);
  commands.length = 0;
  view.render().events.on_key_down({ key: "escape" }, cx);
  assert.deepEqual(commands, []);
});

test("clicking a space heading selects that space and dismisses the picker", async () => {
  const { view, commands, closed, cx } = await picker();
  view.heading({ kind: "space", space: "remote" }, view.rows(), {}).events.on_click({}, cx);
  assert.deepEqual(commands, [["space.select", { id: "remote" }]]);
  assert.deepEqual(closed, ["test-picker"]);
});

test("clicking the already active space also dismisses the picker", async () => {
  const { view, commands, closed, cx } = await picker();
  view.heading({ kind: "space", space: "local" }, view.rows(), {}).events.on_click({}, cx);
  assert.deepEqual(commands, [["space.select", { id: "local" }]]);
  assert.deepEqual(closed, ["test-picker"]);
});

test("shell and mod activation selects only their real tabs", async () => {
  const { view, search, events, commands, cx } = await picker();
  search("Release shell");
  events.submit({}, cx);
  search("Notes");
  events.submit({}, cx);
  assert.deepEqual(commands, [
    ["space.select", { id: "local" }], ["tab.select", { id: "tab-1" }],
    ["space.select", { id: "local" }], ["tab.select", { id: "tab-2" }],
  ]);
});

test("small trackpad deltas scroll without snapping back to the selected row", async () => {
  const { view, cx } = await picker();
  view.listHeight = 300;
  const flatten = node => [node, ...(node?.nodes ?? []).flatMap(flatten)];
  const list = flatten(view.render()).find(node => node?.identifier === "pixel-session-results");
  list.events.on_scroll_wheel({ delta: { y: -10 } }, cx);
  view.render();
  assert.equal(view.scroll, 10);
  assert.equal(view.selection(view.rows()).title, "Task 0");
});

test("published title updates and row removals are reflected while the picker is open", async () => {
  const { view, published, search } = await picker();
  search("ny review");
  assert.equal(view.rows().length, 1);
  published[11].title = "Updated BOL title";
  assert.equal(view.rows().length, 0);
  search("updated bol");
  assert.deepEqual(Array.from(view.rows(), row => row.title), ["Updated BOL title"]);
  published.pop();
  assert.equal(view.rows().length, 0);
});

test("closed or replaced targets and stale shared history can never be reopened", async () => {
  const { view, spaces, panes, commands, published, search, cx } = await picker();
  const target = view.rows().at(-1);
  spaces[1].tabs.pop();
  view.go(target);
  assert.equal(view.rows().length, 11);
  panes[0].terminal = "replacement";
  assert.ok(!view.rows().some(s => s.tab === "tab-0"));
  published.push({ ...published[3], kind: "conversation", title: "Saved history", pane: null });
  assert.ok(!view.rows().some(s => s.title === "Saved history"));
  search("no such title");
  view.render().events.on_key_down({ key: "down" }, cx);
  view.go(view.selection(view.rows()));
  assert.deepEqual(commands, []);
});

test("only Pixel HQ overrides Cmd+P; the native global picker stays intact", async () => {
  const keys = JSON.parse(await readFile(new URL("../../keys.json", import.meta.url), "utf8"));
  assert.equal(keys.global["cmd-p"], "mod.open:picker");
  assert.equal(keys["layout:night-owl-pixel"]["cmd-p"], "mod.open:night-owl-session-picker");
  assert.equal(keys.terminal["cmd-p"], undefined);
});
