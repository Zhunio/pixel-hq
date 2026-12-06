// Tests for the agent renderer now owned by the unified Spaces tree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

function element() {
  const data = { nodes: [], events: {} };
  let node;
  node = new Proxy(data, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "when") return (condition, callback) => { if (condition) callback(node); return node; };
      if (key === "child") return child => { target.nodes.push(child); return node; };
      if (key === "children") return children => { target.nodes.push(...children); return node; };
      if (key === "id") return id => { target.identifier = id; return node; };
      if (key === "bg") return color => { target.background = color; return node; };
      if (key === "pl") return value => { target.leftPadding = value; return node; };
      if (["top", "bottom", "w"].includes(key)) return value => { target[key === "w" ? "width" : key] = value; return node; };
      if (key === "on_click") return callback => { target.events.click = callback; return node; };
      return () => node;
    },
  });
  return node;
}

function identifiers(nodes) {
  return nodes.flatMap(node => typeof node === "object" && node !== null
    ? [node.identifier, ...identifiers(node.nodes ?? [])].filter(id => typeof id === "string") : []);
}

async function sidebar(list, children = [], sort = "priority") {
  const storage = new Map();
  let order;
  const context = vm.createContext({
    console, Date, Map, Set,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  });
  const theme = new Proxy({}, { get: () => "#82aaff" });
  const host = {
    agents: () => list, terminals: () => [...list.map(agent => ({ ...agent, labels: agent.labels ?? {} })), ...children],
    panes: () => [], focused: () => ({}),
    spaces: () => [{ id: "space", name: "Home", folder: "/work/bills-of-materials", tabs: list.map(agent => ({ id: agent.tab, name: agent.title, named: true })) }],
    shared: key => key === "agents.sort" ? sort : null, layoutOptions: () => ({ helpers: "show" }),
    setAgentOrder: value => { order = value; }, window: () => ({ visible: true }),
    hc: async () => ({}), run: () => {},
  };
  const sources = {
    "gpui-kit": { div: element, image: element, svg: element },
    "gpui-base": { h_flex: element },
    "herdr": host,
    "./typography.js": { textSize: value => value },
    "./avatars.js": { duckMood: element, mood: status => status, speciesOf: () => "bot" },
  };
  const source = await readFile(new URL("./agents.js", import.meta.url), "utf8");
  const module = new vm.SourceTextModule(source, { context });
  await module.link(name => {
    const exports = sources[name];
    return new vm.SyntheticModule(Object.keys(exports), function() {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context });
  });
  await module.evaluate();
  const view = new module.namespace.AgentList({}, false);
  return { view, theme, order: () => Array.from(order) };
}

const agent = (address, status, seq) => ({
  address, status, seq, pane: `pane-${address}`, tab: `tab-${address}`,
  title: address, space: "space", space_name: "Home", program: { key: "opencode", name: "OpenCode" },
});

test("default Herdr status groups and keyboard order follow status changes", async () => {
  const list = [agent("idle", "idle", 1), agent("busy", "working", 2), agent("input", "blocked", 3)];
  const { view, theme, order } = await sidebar(list);
  let rows = view.rows(theme, false);
  assert.deepEqual(order(), ["input", "busy", "idle"]);
  assert.deepEqual(Array.from(rows.filter(row => row.identifier?.startsWith("agent-section")), row => row.identifier),
    ["agent-section-status-blocked", "agent-section-status-working", "agent-section-status-idle"]);
  list[1].status = "done";
  rows = view.rows(theme, false);
  assert.ok(identifiers(rows).includes("agent-section-status-done"));
  assert.deepEqual(order(), ["input", "busy", "idle"]);
});

test("default Herdr child terminals remain expandable underneath their parent", async () => {
  const child = { address: "child", parent: "parent", state: "live", status: "working", name: "Helper" };
  const { view, theme } = await sidebar([agent("parent", "working", 1)], [child]);
  assert.ok(identifiers(view.rows(theme, false)).includes("helper-parent-child"));
});

test("space headings show their room, directory title and count without changing navigation or folding", async () => {
  const { view, theme, order } = await sidebar([agent("first", "working", 1), agent("second", "done", 2)], [], "grouped");
  const rows = view.rows(theme, false);
  const header = rows.find(row => row.identifier === "agent-section-space-space");
  const text = nodes => nodes.flatMap(node => typeof node === "string" ? [node] : text(node?.nodes ?? []));
  assert.ok(identifiers([header]).includes("agent-space-room-space"));
  assert.ok(text([header]).includes("bills-of-materials"));
  assert.ok(text([header]).includes("2"));
  assert.deepEqual(order(), ["first", "second"]);
  header.events.click({}, { notify() {} });
  const folded = view.rows(theme, false);
  assert.ok(!identifiers(folded).includes("agent-first"));
  assert.ok(text([folded[0]]).includes("2"));
});

test("unified spaces contain each agent once and follow tab order even when an agent is pinned", async () => {
  const list = [
    agent("regular", "working", 1),
    { ...agent("remote", "idle", 2), space: "other" },
    { ...agent("pinned", "done", 3), pinned: true },
  ];
  const { view, theme, order } = await sidebar(list);
  const rows = view.rows(theme, false, ["other", "space", "empty"]);
  assert.deepEqual(order(), ["remote", "regular", "pinned"]);
  assert.deepEqual(identifiers([...rows.get("other").values()].flat()).filter(id => /^agent-(remote|pinned|regular)$/.test(id)), ["agent-remote"]);
  assert.deepEqual(identifiers([...rows.get("space").values()].flat()).filter(id => /^agent-(remote|pinned|regular)$/.test(id)), ["agent-regular", "agent-pinned"]);
  assert.equal(rows.get("empty").size, 0);
  assert.ok(!identifiers([...rows.values()].flatMap(tabs => [...tabs.values()].flat())).some(id => id.startsWith("agent-section-")));
});

test("unified spaces retain native helper trees and parent helper-count labels", async () => {
  const parent = { ...agent("parent", "working", 1), labels: { "agent.threads": "2" } };
  const child = { address: "child", parent: "parent", state: "live", status: "blocked", name: "Needs input" };
  const { view, theme, order } = await sidebar([parent], [child]);
  const rows = view.rows(theme, false, ["space"]);
  const text = nodes => nodes.flatMap(node => typeof node === "string" ? [node] : text(node?.nodes ?? []));
  assert.ok(identifiers([...rows.get("space").values()].flat()).includes("helper-parent-child"));
  assert.ok(text([...rows.get("space").values()].flat()).includes("×2"));
  assert.deepEqual(order(), ["parent"]);
});

async function spacesSidebar(list = [], paneList = []) {
  const commands = [];
  const context = vm.createContext({ console, Date, Map, Set, localStorage: { setItem() {} } });
  const host = Object.fromEntries([
    "spaces", "machines", "panes", "agents", "run", "openOverlay", "exec", "hc", "home",
    "theme", "shared", "setShared", "watchFolder", "window", "layout", "checking", "settings",
  ].map(name => [name, () => null]));
  host.spaces = () => [{ id: "space" }];
  host.agents = () => list;
  host.panes = () => paneList;
  host.home = () => "/Users/test";
  host.shared = () => ({});
  host.theme = () => ({ foreground: "#d6deeb" });
  host.run = (...args) => commands.push(args);
  const sources = {
    "gpui-kit": { View: class {}, div: element, svg: element, image: element },
    "gpui-base": {
      v_flex: () => Object.assign(element(), { direction: "column" }),
      h_flex: () => Object.assign(element(), { direction: "row" }),
      InputState: {}, Input: {},
    },
    "herdr": host,
    "./typography.js": { textSize: value => value }, "./agents.js": { AgentList: class {} },
    "./avatars.js": { duckWidth: () => 40, DUCK_CENTER: 0.66 },
  };
  const module = new vm.SourceTextModule(await readFile(new URL("./main.js", import.meta.url), "utf8"), { context });
  await module.link(name => {
    const exports = sources[name];
    return new vm.SyntheticModule(Object.keys(exports), function() {
      for (const [key, value] of Object.entries(exports))
        this.setExport(key, name === "herdr" ? (...args) => host[key](...args) : value);
    }, { context });
  });
  await module.evaluate();
  const view = new module.namespace.default();
  view.foldedSpaces = new Set();
  view.agentRows = new Map([["space", new Map([["agent-tab", [element().id("agent-example")]]])]]);
  view.pressed = null;
  return { view, commands, host };
}

test("worktree stations use ordinary one-line room cards without indentation or sidebar Git labels", async () => {
  const { view } = await spacesSidebar();
  const theme = { foreground: "#d6deeb", dim: "#7e93a8" };
  const w = { id: "space", name: "pixel-hq-living-art", tabs: [{ id: "agent-tab" }] };
  const g = { linked: true, top: "/work/pixel-hq-living-art", branch: "living-art", ahead: 2, behind: 1 };
  const row = view.station({ w, i: 0, g }, theme, "#8fa3f0");
  const text = nodes => nodes.flatMap(node => typeof node === "string" ? [node] : text(node?.nodes ?? []));
  const find = (node, id) => node.identifier === id ? node
    : (node.nodes ?? []).filter(child => typeof child === "object").map(child => find(child, id)).find(Boolean);
  assert.ok(find(row, "space-room-space"), "worktrees retain the standard pixel-room thumbnail");
  assert.ok(!find(row, "space-worktree-space"));
  assert.ok(!text([row]).includes("🌿"));
  assert.ok(!text([row]).includes("living-art"), "the branch name belongs in the pane header, not the sidebar");
  assert.deepEqual(text([find(row, "night-owl-space-title-space")]), ["pixel-hq-living-art"]);
  const titleLine = node => (node.nodes ?? []).some(child => child?.identifier === "night-owl-space-title-space")
    ? node : (node.nodes ?? []).filter(child => typeof child === "object").map(titleLine).find(Boolean);
  assert.equal(titleLine(row).direction, "row", "the space name stays on one horizontal line");
  const padded = node => node.leftPadding === 12 || (node.nodes ?? [])
    .filter(child => typeof child === "object").some(padded);
  assert.ok(!padded(row), "worktrees and their sessions have no extra indentation");
  assert.ok(find(row, "agent-example"));

  const parent = view.station({ w, i: 0, g: { ...g, linked: false } }, theme, "#8fa3f0");
  assert.ok(find(parent, "space-room-space"));
  assert.ok(!find(parent, "space-worktree-space"));
  assert.ok(!padded(parent));
});

test("spaces keep Herdr order before and after worktree discovery, including newly created spaces", async () => {
  const { view, commands, host } = await spacesSidebar();
  const worktree = { id: "worktree", folder: "/work/project-feature" };
  const unrelated = { id: "unrelated", folder: "/work/other" };
  const main = { id: "main", folder: "/work/project" };
  const list = [worktree, unrelated, main];
  host.spaces = () => list;
  view.git = {};
  const ids = () => Array.from(view.ordered(), row => row.w.id);
  assert.deepEqual(ids(), ["worktree", "unrelated", "main"], "new spaces appear without waiting for Git");

  view.git[JSON.stringify([null, main.folder])] = { repo: "project", linked: false };
  view.git[JSON.stringify([null, worktree.folder])] = { repo: "project", linked: true };
  assert.deepEqual(ids(), ["worktree", "unrelated", "main"], "Git discovery does not regroup spaces");
  list.splice(0, 3, main, unrelated, worktree);
  assert.deepEqual(ids(), ["main", "unrelated", "worktree"], "manual ordering is respected");
  assert.deepEqual(commands, [], "rendering must not issue space.move commands");
});

test("space disclosure folds only its agent rows, without selecting or moving a space", async () => {
  const { view, commands } = await spacesSidebar();
  const row = { w: { id: "space", name: "Space", active: false, tabs: [{ id: "agent-tab" }] }, i: 0, tree: null };
  const theme = { foreground: "#d6deeb", dim: "#7e93a8" };
  let station = view.station(row, theme, "#8fa3f0");
  assert.ok(identifiers([station]).includes("agent-example"));
  const find = node => node.identifier === "space-agents-toggle-space" ? node
    : (node.nodes ?? []).filter(child => typeof child === "object").map(find).find(Boolean);
  let stopped = false;
  find(station).events.click({}, { stop_propagation() { stopped = true; }, notify() {} });
  station = view.station(row, theme, "#8fa3f0");
  assert.ok(stopped);
  assert.ok(view.foldedSpaces.has("space"));
  assert.ok(!identifiers([station]).includes("agent-example"));
  assert.deepEqual(commands, []);
});

test("spaces show shell and mod tabs without duplicating agent-backed tabs, and select the chosen tab", async () => {
  const { view, commands } = await spacesSidebar([{ space: "space", tab: "agent-tab" }], [
    { pane: "shell-pane", tab: "shell-tab", program: { key: "zsh", name: "Shell" } },
    { pane: "notes-pane", tab: "notes-tab", mod: "notes" },
  ]);
  const row = { w: { id: "space", name: "Space", active: false, tabs: [
    { id: "agent-tab", name: "OpenCode", active: true },
    { id: "shell-tab", name: "Release shell", named: true },
    { id: "notes-tab", name: "Notes", named: true },
  ] }, i: 0, tree: null };
  const theme = { foreground: "#d6deeb", dim: "#7e93a8" };
  const station = view.station(row, theme, "#8fa3f0");
  const ids = identifiers([station]);
  assert.ok(ids.includes("space-tab-shell-tab"), "shell tab must be visible under its space");
  assert.ok(ids.includes("space-tab-notes-tab"), "mod tab must be visible under its space");
  assert.ok(!ids.includes("space-tab-agent-tab"), "agent-backed tab must not be duplicated");
  const find = node => node.identifier === "space-tab-shell-tab" ? node
    : (node.nodes ?? []).filter(child => typeof child === "object").map(find).find(Boolean);
  find(station).events.click({}, { stop_propagation() {} });
  assert.equal(commands[0][0], "space.select");
  assert.equal(commands[0][1].id, "space");
  assert.equal(commands[1][0], "tab.select");
  assert.equal(commands[1][1].id, "shell-tab");
  view.foldedSpaces.add("space");
  assert.ok(!identifiers([view.station(row, theme, "#8fa3f0")]).includes("space-tab-shell-tab"));
});

test("only the selected tab gets a filled highlight, not its active space heading", async () => {
  const { view } = await spacesSidebar([], [{ pane: "shell-pane", tab: "shell-tab", program: { name: "Shell" } }]);
  const row = { w: { id: "space", name: "Space", active: true, tabs: [
    { id: "shell-tab", name: "Shell", active: true },
  ] }, i: 0, tree: null };
  const station = view.station(row, { foreground: "#d6deeb", dim: "#7e93a8" }, "#8fa3f0");
  const find = (node, id) => node.identifier === id ? node
    : (node.nodes ?? []).filter(child => typeof child === "object").map(child => find(child, id)).find(Boolean);
  assert.notEqual(find(station, "space-space").background, "#10293e");
  const marker = find(station, "space-active-marker-space");
  assert.equal(marker.width, 3);
  assert.equal(marker.top, 5);
  assert.equal(marker.bottom, 5);
  assert.equal(marker.background, "#8fa3f0");
  assert.equal(find(station, "space-tab-shell-tab").background, "#10293e");
  row.w.active = false;
  assert.ok(!find(view.station(row, { foreground: "#d6deeb", dim: "#7e93a8" }, "#8fa3f0"),
    "space-active-marker-space"));
});

test("session rows follow tab order with a shell between agents, retaining helpers beneath their parent", async () => {
  const list = [agent("first", "working", 1), agent("last", "idle", 2)];
  const child = { address: "child", parent: "first", state: "live", status: "working", name: "Helper" };
  const rendered = await sidebar(list, [child]);
  const { view } = await spacesSidebar(list,
    [{ pane: "shell-pane", tab: "shell-tab", program: { name: "Shell" } }]);
  view.agentRows = rendered.view.rows(rendered.theme, false, ["space"]);
  const row = { w: { id: "space", name: "Space", tabs: [
    { id: "tab-first" }, { id: "shell-tab", name: "zsh" }, { id: "tab-last" },
  ] }, i: 0, tree: null };
  const ids = identifiers([view.station(row, { foreground: "#d6deeb" }, "#8fa3f0")]);
  assert.deepEqual(ids.filter(id => ["agent-first", "helper-first-child", "space-tab-shell-tab", "agent-last"].includes(id)),
    ["agent-first", "helper-first-child", "space-tab-shell-tab", "agent-last"]);
});

test("existing helper labels render counts for Claude, Hermes, and OpenCode", async () => {
  function text(nodes) {
    return nodes.flatMap(node => typeof node === "string" ? [node] : text(node?.nodes ?? []));
  }
  for (const program of ["claude", "hermes", "opencode"]) {
    const parent = { ...agent("parent", "working", 1),
      program: { key: program, name: program }, labels: { "agent.threads": "2" } };
    const { view, theme } = await sidebar([parent]);
    assert.ok(text(view.rows(theme, false)).includes("×2"), `${program} helper count missing`);
  }
});
