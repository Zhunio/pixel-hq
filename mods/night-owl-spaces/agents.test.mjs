// Tests for the agent renderer now owned by the unified Spaces tree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { CHILD_VIEW_LABEL, OPENCODE_REFRESH_MS, NativeOpenCodeSessions, conversationScopes } from "./opencode-sessions.js";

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
      if (key === "hover") return declare => { target.hoverStyle = element(); declare(target.hoverStyle); return node; };
      if (key === "cursor_pointer") return () => { target.cursor = "pointer"; return node; };
      if (key === "pl") return value => { target.leftPadding = value; return node; };
      if (key === "text_size") return value => { target.textSize = value; return node; };
      if (key === "font_family") return value => { target.fontFamily = value; return node; };
      if (key === "font_bold") return () => { target.fontWeight = 700; return node; };
      if (key === "tooltip") return value => { target.tip = value; return node; };
      if (key === "absolute") return () => { target.position = "absolute"; return node; };
      if (key === "left") return value => { target.left = value; return node; };
      if (key === "size") return value => { target.size = value; return node; };
      if (key === "rounded") return value => { target.radius = value; return node; };
      if (key === "justify_end") return () => { target.justification = "end"; return node; };
      if (key === "mr") return value => { target.rightMargin = value; return node; };
      if (["top", "bottom", "w"].includes(key)) return value => { target[key === "w" ? "width" : key] = value; return node; };
      if (key === "on_click") return callback => { target.events.click = callback; return node; };
      if (key === "on_mouse_down") return (button, callback) => { target.events[`down-${button}`] = callback; return node; };
      if (key === "on_mouse_up") return (button, callback) => { target.events[`up-${button}`] = callback; return node; };
      if (key === "on_mouse_move") return callback => { target.events.move = callback; return node; };
      if (key === "on_size_change") return callback => { target.events.size = callback; return node; };
      return () => node;
    },
  });
  return node;
}

function identifiers(nodes) {
  return nodes.flatMap(node => typeof node === "object" && node !== null
    ? [node.identifier, ...identifiers(node.nodes ?? [])].filter(id => typeof id === "string") : []);
}

async function typographyModule(context, host) {
  const module = new vm.SourceTextModule(await readFile(new URL("./typography.js", import.meta.url), "utf8"), { context });
  await module.link(() => new vm.SyntheticModule(["settings"], function() {
    this.setExport("settings", () => host.settings());
  }, { context }));
  return module;
}

async function sidebar(list, children = [], sort = "priority", fontSettings = { font_size: 12 }) {
  const storage = new Map();
  const commands = [], labels = [];
  let order;
  const context = vm.createContext({
    console, Date, Map, Set,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  });
  const theme = new Proxy({}, { get: () => "#82aaff" });
  const host = {
    agents: () => list, terminals: () => [...list.map(agent => ({ ...agent, state: "live", labels: { "herdr.space": agent.space, ...agent.labels } })), ...children],
    panes: () => [], focused: () => ({}),
    spaces: () => [{ id: "space", name: "Home", folder: "/work/bills-of-materials", tabs: list.map(agent => ({ id: agent.tab, name: agent.title, named: true })) }],
    shared: key => key === "agents.sort" ? sort : null, layoutOptions: () => ({ helpers: "show" }),
    setAgentOrder: value => { order = value; }, window: () => ({ visible: true }),
    hc: async args => { labels.push(args); return { code: 0 }; },
    exec: async () => ({ code: 1 }), checking: () => false,
    run: (...args) => commands.push(args), notify: () => {},
    openOverlay: options => commands.push(["openOverlay", options]),
    settings: () => fontSettings,
  };
  const sources = {
    "gpui-kit": { div: element, image: element, svg: element },
    "gpui-base": { h_flex: element },
    "herdr": host,
    "./avatars.js": {
      duckMood: mood => Object.assign(element(), { avatarMood: mood }), mood: status => status,
      speciesOf: () => "bot", duckWidth: () => 30, DUCK_CENTER: 0.7,
    },
    "./opencode-sessions.js": { CHILD_VIEW_LABEL, OPENCODE_REFRESH_MS, NativeOpenCodeSessions, conversationScopes },
  };
  const source = await readFile(new URL("./agents.js", import.meta.url), "utf8");
  const module = new vm.SourceTextModule(source, { context });
  await module.link(async name => {
    if (name === "./typography.js") return typographyModule(context, host);
    const exports = sources[name];
    return new vm.SyntheticModule(Object.keys(exports), function() {
      for (const [key, value] of Object.entries(exports))
        this.setExport(key, name === "herdr" ? (...args) => host[key](...args) : value);
    }, { context });
  });
  await module.evaluate();
  const view = new module.namespace.AgentList({}, false);
  // Native API cache, not legacy plugin labels.
  const seed = list.find(agent => agent.labels?.["test.native.sessions"]);
  if (seed) {
    const snapshot = JSON.parse(seed.labels["test.native.sessions"]);
    view.openCode.cache.set(JSON.stringify([null, "/work/bills-of-materials"]), { sessions: snapshot.sessions });
    view.openCode.io.exec = async (_command, args) => ({ code: 0, stdout: JSON.stringify({
      data: { ...snapshot.sessions.find(session => args[2].endsWith(session.id)), location: { directory: "/work/bills-of-materials" } },
    }) });
    for (const agent of list) agent.labels["pixel-hq.opencode.session"] = snapshot.selected;
  }
  return { view, host, theme, commands, labels, order: () => Array.from(order) };
}

const agent = (address, status, seq) => ({
  address, status, seq, pane: `pane-${address}`, tab: `tab-${address}`,
  title: address, space: "space", space_name: "Home", program: { key: "opencode", name: "OpenCode" },
});

test("OpenCode fallback titles omit terminal branding without changing other programs", async () => {
  const list = [
    { ...agent("coordinator", "idle", 1), title: "OC | Task Coordinator" },
    { ...agent("shell", "idle", 2), title: "OC | Keep this shell title", program: { key: "shell" } },
  ];
  const { view, theme } = await sidebar(list);
  const text = node => typeof node === "string" ? node : (node?.nodes ?? []).map(text).join("");
  const rows = view.rows(theme, false, ["space"]).get("space");
  assert.ok(text(rows.get("tab-coordinator")[0]).includes("Task Coordinator"));
  assert.ok(!text(rows.get("tab-coordinator")[0]).includes("OC |"));
  assert.ok(text(rows.get("tab-shell")[0]).includes("OC | Keep this shell title"));
});

test("mixed-checkout sessions keep native titles and durations when the active tab changes", async () => {
  const list = [
    { ...agent("review", "idle", 1), title: "OC | NY BOL Review", labels: { "pixel-hq.opencode.session": "ses_review" } },
    { ...agent("recovery", "idle", 2), title: "OC | Old recovery title", labels: { "pixel-hq.opencode.session": "ses_recovery" } },
  ];
  const { view, host, theme } = await sidebar(list);
  const space = host.spaces()[0];
  const paneList = list.map((a, i) => ({ pane: a.pane, terminal: a.address, tab: a.tab,
    cwd: i ? "/work/bills-of-materials-ny-recovery" : "/work/bills-of-materials" }));
  host.spaces = () => [space];
  host.panes = () => paneList;
  for (const [directory, id, title] of [
    ["/work/bills-of-materials", "ses_review", "NY BOL Review"],
    ["/work/bills-of-materials-ny-recovery", "ses_recovery", "NY Recovery"],
  ]) view.openCode.cache.set(JSON.stringify([null, directory]), {
    sessions: [{ id, title, status: "idle", since: Date.now() - 120000, helpers: 0 }],
  });
  const git = {
    [JSON.stringify([null, "/work/bills-of-materials"])]: { linked: false, top: "/work/bills-of-materials" },
    [JSON.stringify([null, "/work/bills-of-materials-ny-recovery"])]: { linked: true, top: "/work/bills-of-materials-ny-recovery" },
  };
  const text = node => typeof node === "string" ? node : (node?.nodes ?? []).map(text).join("");
  for (const tab of space.tabs) {
    space.tabs.forEach(item => { item.active = item.id === tab.id; });
    const rows = view.rows(theme, false, ["space"], git).get("space");
    assert.equal(rows.get("tab-review")[0].identifier, "opencode-session-space-ses_review");
    assert.equal(rows.get("tab-recovery")[0].identifier, "opencode-session-space-ses_recovery");
    assert.ok(text(rows.get("tab-recovery")[0]).includes("NY Recovery"));
    assert.ok(!text(rows.get("tab-recovery")[0]).includes("Old recovery title"));
    assert.ok(!text(rows.get("tab-review")[0]).includes("🌿"));
    assert.equal(rows.get("tab-recovery")[0].nodes.at(-2).nodes[0], "🌿");
    assert.equal(rows.get("tab-recovery")[0].nodes.at(-1).nodes[0], "2m");
  }
});

test("fallback worktree rows show a leaf immediately before duration, not on main-checkout rows", async () => {
  const list = [agent("main", "idle", 1), agent("tree", "idle", 2)];
  const { view, host, theme } = await sidebar(list);
  host.panes = () => list.map(a => ({ pane: a.pane, terminal: a.address, tab: a.tab, cwd: `/work/${a.address}` }));
  const git = {
    [JSON.stringify([null, "/work/main"])]: { linked: false, top: "/work/main" },
    [JSON.stringify([null, "/work/tree"])]: { linked: true, top: "/work/tree" },
  };
  const rows = view.rows(theme, false, ["space"], git).get("space");
  assert.ok(!identifiers(rows.get("tab-main")).includes("worktree-main"));
  assert.equal(rows.get("tab-tree")[0].nodes.at(-2).nodes[0], "🌿");
  assert.equal(rows.get("tab-tree")[0].nodes.at(-1).nodes[0], "<1m");
});

test("worktree leaves align beside fixed-width right-aligned durations in native and conversation rows", async () => {
  const list = [agent("short", "idle", 1), agent("long", "idle", 2)];
  const { view, theme } = await sidebar(list);
  view.rows(theme, false, ["space"]);
  const now = Date.now();
  for (const [a, elapsed, expected] of [
    [list[0], 2 * 60000, "2m"], [list[1], 16 * 3600000, "16h"],
  ]) {
    const host = { ...a, worktree: "/work/tree" };
    view.changed[a.address].at = now - elapsed;
    const fallback = view.row(theme, host, { label: a.title, detail: a.title }, [], now, false, false, false);
    const conversation = view.conversationRow(theme, { space: "space" }, host,
      { id: `ses_${a.address}`, title: a.title, since: now - elapsed, helpers: 0 }, now);
    for (const row of [fallback, conversation]) {
      const leaf = row.nodes.at(-2), duration = row.nodes.at(-1);
      assert.equal(leaf.nodes[0], "🌿");
      assert.equal(leaf.width, 16);
      assert.equal(leaf.rightMargin, -5);
      assert.equal(duration.nodes[0], expected);
      assert.equal(duration.width, 24);
      assert.equal(duration.justification, "end");
    }
  }
});

test("sidebar publishes its rendered native conversation titles and real terminal targets, not unopened history", async () => {
  const parent = { ...agent("host", "idle", 1), labels: {
    "test.native.sessions": JSON.stringify({ selected: "ses_open", sessions: [
      { id: "ses_open", title: "NY BOL Review", status: "idle", since: null },
      { id: "ses_saved", title: "Unopened history", status: "idle", since: null },
    ] }),
  } };
  const { view, theme } = await sidebar([parent]);
  view.rows(theme, false, ["space"]);
  const targets = [...view.sessionTargets("space").values()].flat();
  assert.deepEqual(Array.from(targets, target => ({ title: target.title, pane: target.pane, terminal: target.terminal })),
    [{ title: "NY BOL Review", pane: "pane-host", terminal: "host" }]);
});

test("sidebar publishes every session before applying shortcut limits, retaining folded space and machine order", async () => {
  const { view, host } = await spacesSidebar();
  const stored = new Map(), writes = [];
  host.shared = key => stored.get(key);
  host.setShared = (key, value) => { writes.push(key); stored.set(key, value); };
  const local = { id: "local", name: "Home", tabs: [{ id: "shell", name: "Release shell", named: true }] };
  const remote = { id: "remote", name: "Warehouse", machine: "studio", tabs: Array.from({ length: 11 }, (_, i) => ({ id: `tab-${i}` })) };
  view.agentRows = new Map();
  view.agentList.sessionTargets = id => id === "local" ? new Map() : new Map(remote.tabs.map((tab, i) => [
    tab.id, [{ kind: "terminal", pane: `pane-${i}`, terminal: `studio/t${i}`, title: `Review ${i}`, row: element() }],
  ]));
  view.foldedSpaces.add("remote");
  // A manually reordered machine block: remote first, local last.
  view.prepareSessions({}, [remote, local]);
  const sessions = stored.get("pixel-hq.sessions.v1");
  assert.deepEqual(Array.from(sessions, s => s.title),
    ["Review 0", "Review 1", "Review 2", "Review 3", "Review 4", "Review 5", "Review 6", "Review 7", "Review 8", "Review 9", "Review 10", "Release shell"]);
  assert.equal(sessions[0].machine, "studio");
  assert.equal(sessions[11].kind, "tab");
  assert.equal(view.quickSessions.length, 10);
  assert.ok(!JSON.stringify(sessions).includes('"row"'));
  view.prepareSessions({}, [remote, local]);
  assert.equal(writes.length, 1, "unchanged render must not cause a shared-state invalidation loop");
  view.prepareSessions({}, [local]);
  assert.deepEqual(Array.from(stored.get("pixel-hq.sessions.v1"), s => s.title), ["Release shell"]);
});

test("picker reuses sidebar agent and conversation rows with the same titles, duration, counts and helper tree", async () => {
  const parent = { ...agent("host", "working", 1), labels: {
    "test.native.sessions": JSON.stringify({ selected: "ses_open", sessions: [
      { id: "ses_open", title: "NY BOL Review", status: "working", since: Date.now(), children: [
        { id: "ses_child", kind: "subagent", title: "Research subagent", status: "working" },
        { id: "sh_demo", kind: "shell", title: "Count to sixty" },
      ] },
    ] }),
    "agent.threads": "2",
  } };
  const child = { address: "helper", parent: "host", state: "live", status: "working", name: "Research helper" };
  const { view, theme, commands } = await sidebar([parent], [child]);
  const text = nodes => nodes.flatMap(node => typeof node === "string" ? [node] : text(node?.nodes ?? []));
  const original = [...view.rows(theme, false, ["space"]).get("space").values()].flat();
  const target = [...view.sessionTargets("space").values()].flat()[0];
  const rendered = view.renderSessionTarget(theme, { ...target, space: "space" });
  assert.deepEqual(Array.from(text(rendered)), Array.from(text(original)));
  assert.deepEqual(Array.from(identifiers(rendered)), Array.from(identifiers(original)));
  assert.deepEqual(Array.from(text(rendered.slice(1))), ["Research subagent", "Count to sixty", "Research helper"]);
  assert.ok(!text(rendered).some(label => label.startsWith("×")));
  const [subagentIcon, shellIcon] = rendered.slice(1, 3).map(row => row.nodes.at(-2));
  assert.equal(subagentIcon.width, 30);
  assert.equal(shellIcon.width, subagentIcon.width);
  assert.equal(shellIcon.nodes[0].left + shellIcon.nodes[0].size / 2, 21);
  const [firstBranch, secondBranch, lastBranch] = rendered.slice(1).map(row => row.nodes[0]);
  for (const branch of [firstBranch, secondBranch]) {
    assert.ok(branch.nodes.some(segment => segment.top === -4 && segment.bottom === 0),
      "the vertical branch must reach the next sibling");
  }
  assert.ok(!lastBranch.nodes.some(segment => segment.bottom === 0),
    "the final elbow must stop at the last child");
  rendered.find(row => row.identifier === "opencode-child-host-sh_demo").events.click();
  assert.equal(commands.at(-1)[1].props.shellOutput.child.id, "sh_demo");
  assert.ok(identifiers(rendered).includes("helper-host-helper"));
  const normal = await sidebar([agent("native", "idle", 1)]);
  const nativeRows = [...normal.view.rows(normal.theme, false, ["space"]).get("space").values()].flat();
  const nativeTarget = [...normal.view.sessionTargets("space").values()].flat()[0];
  assert.deepEqual(Array.from(text(normal.view.renderSessionTarget(normal.theme, { ...nativeTarget, space: "space" }))), Array.from(text(nativeRows)));
});

test("session titles and duration labels stay fixed when the terminal font changes", async () => {
  const fontSettings = { font_size: 12 };
  const { view, theme } = await sidebar([{ ...agent("example", "working", 1), title: "Font scale example" }], [], "priority", fontSettings);
  const flatten = values => values.flatMap(node => [node, ...flatten(node?.nodes ?? [])]);
  for (const fontSize of [12, 18, 8]) {
    fontSettings.font_size = fontSize;
    const rendered = flatten(view.rows(theme, false));
    const title = rendered.find(node => node?.nodes?.includes("Font scale example"));
    assert.ok(title, JSON.stringify(rendered.filter(node => typeof node === "string")));
    assert.equal(title.textSize, 12);
    assert.ok(rendered.some(node => Object.hasOwn(node ?? {}, "textSize") && node.textSize === 10));
  }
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

test("a shell job uses the same working avatar as its subagent and disappears when it exits", async () => {
  const subagent = { address: "worker", parent: "parent", state: "live", status: "working" };
  const loginShell = { address: "prompt", parent: "worker", state: "live", argv: ["/bin/zsh", "-l"], program: { shell: true } };
  const batch = { address: "batch", parent: "worker", state: "live", argv: ["/bin/zsh", "run-batches.zsh"], program: { shell: true } };
  const { view, theme } = await sidebar([agent("parent", "idle", 1)], [subagent, loginShell, batch]);
  const render = () => [...view.rows(theme, false, ["space"]).get("space").values()].flat();
  const helper = (rows, name) => rows.find(row => row.identifier === `helper-parent-${name}`);
  const avatarMood = row => row.nodes.flatMap(node => node.nodes ?? []).find(node => Object.hasOwn(node, "avatarMood"))?.avatarMood;

  let rows = render();
  assert.equal(avatarMood(helper(rows, "worker")), "working");
  assert.equal(avatarMood(helper(rows, "batch")), "working");
  assert.notEqual(avatarMood(helper(rows, "prompt")), "working");

  batch.state = "finished";
  rows = render();
  assert.ok(!identifiers(rows).includes("helper-parent-batch"));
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
  const parent = { ...agent("parent", "working", 1), labels: { "agent.threads": "2", "agent.jobs": "1" } };
  const child = { address: "child", parent: "parent", state: "live", status: "blocked", name: "Needs input" };
  const { view, theme, order } = await sidebar([parent], [child]);
  const rows = view.rows(theme, false, ["space"]);
  const rendered = [...rows.get("space").values()].flat();
  assert.ok(identifiers(rendered).includes("helper-parent-child"));
  const badge = rendered[0].nodes.find(node => node.tip === "2 running subagents");
  assert.equal(badge.nodes.filter(node => node.nodes?.[0]?.avatarMood === "stab").length, 1);
  assert.equal(badge.nodes.at(-1).nodes[0], "×2");
  assert.equal(rendered[0].nodes.find(node => node.tip === "1 running shell command")?.nodes.at(-1).nodes[0], "×1");
  assert.deepEqual(order(), ["parent"]);
});

async function spacesSidebar(list = [], paneList = [], fontSettings = { font_size: 12 }) {
  const commands = [];
  const context = vm.createContext({ console, Date, Map, Set, localStorage: { setItem() {} } });
  const host = Object.fromEntries([
    "spaces", "machines", "panes", "agents", "run", "openOverlay", "exec", "hc", "home",
    "theme", "shared", "setShared", "watchFolder", "window", "layout", "checking", "settings", "nextCommand", "notify", "props",
  ].map(name => [name, () => null]));
  host.spaces = () => [{ id: "space" }];
  host.agents = () => list;
  host.panes = () => paneList;
  host.home = () => "/Users/test";
  host.shared = () => ({});
  host.theme = () => ({ foreground: "#d6deeb" });
  host.settings = () => fontSettings;
  host.run = (...args) => commands.push(args);
  const sources = {
    "gpui-kit": { View: class {}, div: element, svg: source => Object.assign(element(), { source }), image: source => Object.assign(element(), { source }) },
    "gpui-base": {
      v_flex: () => Object.assign(element(), { direction: "column" }),
      h_flex: () => Object.assign(element(), { direction: "row" }),
      InputState: {}, Input: {},
    },
    "herdr": host, "./agents.js": { AgentList: class {} },
    "./session-picker.js": { default: class {
      init(props) { this.sidebar = props.sidebar; }
      render() { return element().id("picker-role"); }
    } },
    "./avatars.js": { duckWidth: () => 40, DUCK_CENTER: 0.66, tabLoading: () => element().id("pixel-loading") },
  };
  const module = new vm.SourceTextModule(await readFile(new URL("./main.js", import.meta.url), "utf8"), { context });
  await module.link(async name => {
    if (name === "./typography.js") return typographyModule(context, host);
    if (name === "./scenery.js") {
      const scenery = new vm.SourceTextModule(await readFile(new URL("./scenery.js", import.meta.url), "utf8"), { context });
      await scenery.link(() => new vm.SyntheticModule(["div", "View"], function() {
        this.setExport("div", element);
        this.setExport("View", class {});
      }, { context }));
      return scenery;
    }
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
  view.agentList = { spaceSummary: () => undefined, sessionTargets: () => new Map() };
  return { view, commands, host };
}

test("Spaces picker role starts no sidebar Git, machine or conversation discovery timers", async () => {
  const { view, host, commands } = await spacesSidebar();
  host.props = () => ({ picker: true });
  view.init({}, {
    new() { assert.fail("picker must not mount sidebar scenery"); },
    spawn() { assert.fail("picker must not start sidebar command or discovery tasks"); },
    timer: { every() { assert.fail("picker must not start sidebar discovery timers"); } },
  });
  assert.equal(view.picker.sidebar, view);
  assert.equal(view.render().identifier, "picker-role");
  assert.deepEqual(commands, []);
});

test("space directory headings stay fixed when the terminal font changes", async () => {
  const fontSettings = { font_size: 12 };
  const { view } = await spacesSidebar([], [], fontSettings);
  const flatten = node => [node, ...(node?.nodes ?? []).flatMap(flatten)];
  const row = { w: { id: "space", name: "pixel-hq", tabs: [] }, i: 0 };
  for (const fontSize of [12, 18, 8]) {
    fontSettings.font_size = fontSize;
    const tree = view.station(row, { foreground: "#d6deeb", dim: "#7e93a8" }, "#8fa3f0");
    const title = flatten(tree).find(node => node?.identifier === "night-owl-space-title-space");
    assert.equal(title.textSize, 12);
  }
});

test("expanded space headers declare a hand cursor and subtle hover even for the selected space", async () => {
  const { view } = await spacesSidebar();
  const t = { foreground: "#d6deeb", hover: "#10293e" };
  for (const active of [true, false]) {
    const row = view.row({ w: { id: "space", name: "pixel-hq", tabs: [], active }, i: 0 }, t, "#8fa3f0");
    assert.deepEqual({ cursor: row.cursor, hover: row.hoverStyle?.background },
      { cursor: "pointer", hover: "#10293e" });
    assert.equal(identifiers([row]).includes("space-active-marker-space"), active);
  }
});

test("compact space rows declare a hand cursor and retain inactive hover and selection", async () => {
  const { view, commands } = await spacesSidebar();
  const t = { foreground: "#d6deeb", selected: "#10293e", hover: "#16354c" };
  for (const active of [true, false]) {
    const tree = view.compact({ w: { id: "space", active }, i: 0 }, t);
    const flatten = node => [node, ...(node?.nodes ?? []).flatMap(flatten)];
    const row = flatten(tree).find(node => node?.identifier === "space-space");
    assert.equal(row.cursor, "pointer");
    if (!active) assert.equal(row.hoverStyle?.background, "#16354c");
    row.events.click();
    assert.deepEqual(JSON.parse(JSON.stringify(commands.at(-1))), ["space.select", { id: "space" }]);
  }
});

test("space header clicks and same-machine drag reorder keep their existing commands", async () => {
  const { view, host, commands } = await spacesSidebar();
  const spaces = [{ id: "space", name: "Home", tabs: [] }, { id: "second", name: "Second", tabs: [] }];
  host.spaces = () => spaces;
  const t = { foreground: "#d6deeb", hover: "#10293e" };
  const first = view.row({ w: spaces[0], i: 0 }, t, "#8fa3f0");
  const second = view.row({ w: spaces[1], i: 1 }, t, "#8fa3f0");
  const cx = { notify() {} };
  first.events["down-left"]();
  first.events["up-left"]({}, cx);
  assert.deepEqual(JSON.parse(JSON.stringify(commands.at(-1))), ["space.select", { id: "space" }]);
  first.events["down-left"]();
  second.events.move({}, cx);
  second.events["up-left"]({}, cx);
  assert.deepEqual(JSON.parse(JSON.stringify(commands.at(-1))), ["space.move", { id: "space", index: 2 }]);
  assert.equal(view.pressed, null);
  assert.equal(view.over, null);
});

test("sidebar wall stays behind navigation without a reserved lower nook", async () => {
  const { view, host, commands } = await spacesSidebar();
  host.layout = () => ({ id: "sidebar", size: { px: 365 } });
  host.spaces = () => [];
  host.agents = () => [];
  host.theme = () => ({ background: "#011627", foreground: "#d6deeb", dim: "#7e93a8" });
  const existingRow = element().id("existing-navigation-row").on_click(() => host.run("space.select", { id: "space" }));
  view.grouped = () => [existingRow];
  view.scenerySize = { width: 365, height: 700 };
  const rendered = view.render();
  assert.equal(rendered.nodes[0].identifier, "workspace-architecture", "scenery paints before navigation");
  const scroll = rendered.nodes.find(node => node.identifier === "night-owl-workspace-scroll");
  const nook = rendered.nodes.find(node => node.identifier === "pixel-hq-desk-nook");
  assert.ok(scroll.nodes.includes(existingRow), "original navigation element is reused intact");
  assert.equal(nook, undefined, "no fixed lower nook takes height away from Spaces");
  existingRow.events.click();
  assert.deepEqual(commands.at(-1), ["space.select", { id: "space" }]);
  const add = rendered.nodes.flatMap(node => node.nodes ?? []).find(node => node.identifier === "space-new");
  add.events.click();
  assert.deepEqual(commands.at(-1), ["space.new"]);
  const artworkUpdates = [];
  view.architecture = { set_props: size => artworkUpdates.push(["wall", size]) };
  const retained = view.render();
  assert.ok(retained.nodes.includes(view.architecture),
    "navigation mounts the retained wall instead of rebuilding its rectangles");
  retained.events.size({ width: 300, height: 700 }, { notify() {} });
  assert.equal(artworkUpdates.length, 1);
  assert.ok(artworkUpdates.every(([, size]) => size.width === 300));
  assert.equal(artworkUpdates[0][1].height, 700);
  host.layout = () => ({ id: "sidebar", size: { px: 44 } });
  const collapsed = identifiers([view.render()]);
  assert.ok(!collapsed.includes("pixel-hq-desk-nook") && !collapsed.includes("workspace-architecture"),
    "collapsed rail prioritizes its existing navigation");
});

test("worktree stations show repo plus checkout on an ordinary one-line room card", async () => {
  const { view } = await spacesSidebar();
  const theme = { foreground: "#d6deeb", dim: "#7e93a8" };
  const w = { id: "space", name: "pixel-hq-living-art", tabs: [{ id: "agent-tab" }] };
  const g = { name: "pixel-hq", linked: true, top: "/work/pixel-hq-living-art", branch: "living-art", ahead: 2, behind: 1 };
  const row = view.station({ w, i: 0, g }, theme, "#8fa3f0");
  const text = nodes => nodes.flatMap(node => typeof node === "string" ? [node] : text(node?.nodes ?? []));
  const find = (node, id) => node.identifier === id ? node
    : (node.nodes ?? []).filter(child => typeof child === "object").map(child => find(child, id)).find(Boolean);
  assert.ok(find(row, "space-room-space"), "worktrees retain the standard pixel-room thumbnail");
  assert.ok(!find(row, "space-worktree-space"));
  assert.ok(!text([row]).includes("🌿"));
  assert.ok(!text([row]).includes("living-art"), "the branch name belongs in the pane header, not the sidebar");
  assert.deepEqual(text([find(row, "night-owl-space-title-space")]), ["pixel-hq · living-art"]);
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

test("station titles keep the repo name and shorten only a matching worktree folder prefix", async () => {
  const { view } = await spacesSidebar();
  const w = { id: "space", name: "Bills", folder: "/work/bills-of-lading", tabs: [] };
  const t = { foreground: "#d6deeb" };
  const flatten = node => [node, ...(node?.nodes ?? []).flatMap(flatten)];
  for (const [top, linked, expected] of [
    ["/work/bills-of-lading", false, "bills-of-lading"],
    ["/work/bills-of-lading-ny-recovery", true, "bills-of-lading · ny-recovery"],
    ["/work/custom-checkout", true, "bills-of-lading · custom-checkout"],
  ]) {
    const tree = view.card(w, 0, { name: "bills-of-lading", top, linked }, "#8fa3f0", t);
    assert.deepEqual(flatten(tree).find(node => node?.identifier === "night-owl-space-title-space").nodes, [expected]);
  }
});

test("Git discovery checks inactive session directories too and keeps remote checkouts separate", async () => {
  const { view, host } = await spacesSidebar();
  const space = { id: "space", folder: "/work/repo", tabs: [{ id: "main", active: true }, { id: "tree" }] };
  const remote = { ...space, id: "studio/space", machine: "studio", tabs: [{ id: "remote" }] };
  const paneList = [
    { pane: "main-pane", tab: "main", cwd: "/work/repo" },
    { pane: "tree-pane", tab: "tree", cwd: "/work/repo-feature" },
    { pane: "remote-pane", tab: "remote", cwd: "/work/repo-feature" },
  ];
  Object.assign(view, { git: {}, at: {}, busy: {}, ready: {}, checked: {}, unsure: new Set(), folded: new Set() });
  host.machines = () => [];
  host.window = () => ({ active: true });
  assert.deepEqual(Array.from(view.due(1000, [space, remote], paneList)).sort(), [
    JSON.stringify([null, "/work/repo"]), JSON.stringify([null, "/work/repo-feature"]),
    JSON.stringify(["studio", "/work/repo-feature"]),
  ].sort());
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

test("a generic foreground command keeps the shell icon and uses the pixel loading animation", async () => {
  const shellProgram = { name: "zsh", key: "shell", shell: true, icon: "icons/shell.svg", tint: true };
  const pane = { terminal: "shell", pane: "shell-pane", tab: "shell-tab", program: shellProgram };
  const { view } = await spacesSidebar([], [pane]);
  const space = { id: "space", tabs: [{ id: "shell-tab" }] };
  const flatten = node => [node, ...(node?.nodes ?? []).flatMap(flatten)];
  for (const [program, working] of [
    [shellProgram, false],
    [{ name: "sleep", key: "program", shell: false, icon: "icons/program.svg", tint: true }, true],
    [shellProgram, false],
  ]) {
    pane.program = program;
    const row = view.tabRows(space, {}).get("shell-tab").row;
    const sources = flatten(row).map(node => node?.source).filter(source => typeof source === "string");
    assert.deepEqual(sources, ["icons/shell.svg"]);
    const ids = identifiers([row]);
    assert.equal(ids.includes("pixel-loading"), working);
    if (working) assert.ok(ids.indexOf("pixel-loading") < ids.indexOf("space-tab-icon-shell-tab"));
  }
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

test("OpenCode rows show only the open conversation and focus its actual terminal", async () => {
  const parent = { ...agent("host", "working", 1), focused: true, labels: {
    "test.native.sessions": JSON.stringify({ selected: "ses_a", sessions: [
      { id: "ses_a", title: "First conversation", status: "working", since: 100 },
      { id: "ses_b", title: "Second conversation", status: "blocked", since: 100, helpers: 2 },
    ] }),
  } };
  const { view, theme, commands, labels } = await sidebar([parent]);
  const rows = [...view.rows(theme, false, ["space"]).get("space").values()].flat();
  assert.deepEqual(identifiers(rows).filter(id => id.startsWith("opencode-session-")),
    ["opencode-session-space-ses_a"]);
  assert.ok(!identifiers(rows).includes("agent-host"));
  assert.equal(view.spaceSummary("space").count, 1);
  assert.equal(view.spaceSummary("space").blocked, 0);
  const tasks = [];
  rows[0].events.click({}, { spawn(fn) { tasks.push(fn({})); } });
  await Promise.all(tasks);
  assert.equal(commands[0][0], "pane.focus");
  assert.equal(commands[0][1].terminal, "host");
  assert.equal(labels.length, 0);
});

test("projected conversations preserve native helper folding and force needs-input helpers open", async () => {
  const parent = { ...agent("host", "working", 1), labels: {
    "test.native.sessions": JSON.stringify({ selected: "ses_a", sessions: [
      { id: "ses_a", title: "Conversation", status: "idle" },
    ] }),
  } };
  const child = { address: "child", parent: "host", state: "live", status: "working", name: "Helper" };
  const { view, theme } = await sidebar([parent], [child]);
  const render = () => [...view.rows(theme, false, ["space"]).get("space").values()].flat();
  const find = (node, id) => node.identifier === id ? node
    : (node.nodes ?? []).filter(child => typeof child === "object").map(child => find(child, id)).find(Boolean);
  let rows = render();
  assert.ok(identifiers(rows).includes("helper-host-child"));
  find(rows[0], "helper-fold-host").events.click({}, { stop_propagation() {}, notify() {} });
  assert.ok(!identifiers(render()).includes("helper-host-child"));
  child.status = "blocked";
  rows = render();
  assert.ok(identifiers(rows).includes("helper-host-child"));
  assert.equal(view.spaceSummary("space").blocked, 1);
});

test("deduplicating a conversation never hides the other host's native helper tree", async () => {
  const labels = { "test.native.sessions": JSON.stringify({ selected: "ses_a", sessions: [
    { id: "ses_a", title: "Conversation", status: "idle" },
  ] }) };
  const first = { ...agent("first", "idle", 1), focused: true, labels };
  const second = { ...agent("second", "working", 2), labels };
  const child = { address: "child", parent: "second", state: "live", status: "working", name: "Helper" };
  const { view, theme, order } = await sidebar([first, second], [child]);
  const rows = [...view.rows(theme, false, ["space"]).get("space").values()].flat();
  assert.equal(identifiers(rows).filter(id => id.startsWith("opencode-session-")).length, 1);
  assert.ok(identifiers(rows).includes("helper-second-child"));
  assert.ok(identifiers(rows).includes("helper-fold-second"));
  assert.deepEqual(order(), ["first", "second"]);
});

test("a unique native title suppresses duplicate display only and never becomes a terminal reuse ID", async () => {
  const { view, theme } = await sidebar([{ ...agent("host", "idle", 1), title: "OC | Conversation" }]);
  view.openCode.cache.set(JSON.stringify([null, "/work/bills-of-materials"]), { sessions: [
    { id: "ses_a", title: "Conversation", status: "idle", helpers: 0, since: null },
  ] });
  const rows = [...view.rows(theme, false, ["space"]).get("space").values()].flat();
  assert.ok(!identifiers(rows).includes("agent-host"));
  assert.deepEqual(identifiers(rows).filter(id => id.startsWith("opencode-session-")), ["opencode-session-space-ses_a"]);
  assert.equal(view.spaceSummary("space").count, 1);
});

test("native discovery order cannot reorder already-open conversations relative to their Herdr tabs", async () => {
  const list = [
    { ...agent("first", "idle", 1), title: "OC | Adding the Herd app" },
    { ...agent("second", "idle", 2), title: "OC | Grok Bot" },
    { ...agent("third", "working", 3), title: "OC | Herdr Pixel HQ" },
  ];
  const { view, theme } = await sidebar(list);
  view.openCode.cache.set(JSON.stringify([null, "/work/bills-of-materials"]), { sessions: [
    { id: "ses_grok", title: "Grok Bot", status: "idle", helpers: 0, since: null },
    { id: "ses_herdr", title: "Herdr Pixel HQ", status: "working", helpers: 0, since: null },
    { id: "ses_adding", title: "Adding the Herd app", status: "idle", helpers: 0, since: null },
    { id: "ses_unopened", title: "Unopened", status: "idle", helpers: 0, since: null },
  ] });
  const tabs = view.rows(theme, false, ["space"]).get("space");
  const ids = identifiers([...tabs.values()].flat()).filter(id => id.startsWith("opencode-session-"));
  assert.deepEqual(ids, ["opencode-session-space-ses_adding", "opencode-session-space-ses_grok",
    "opencode-session-space-ses_herdr"]);
  assert.ok(identifiers(tabs.get("tab-first")).includes("opencode-session-space-ses_adding"));
});

test("session navigation never reopens saved history when the space has only one tab", async () => {
  const parent = { ...agent("host", "idle", 1), focused: true, labels: {
    "test.native.sessions": JSON.stringify({ selected: "ses_a", sessions: [
      { id: "ses_a", title: "Opened", status: "idle", since: null },
      { id: "ses_b", title: "Unopened", status: "idle", since: null },
    ] }),
  } };
  const rendered = await sidebar([parent]);
  const { view, host } = await spacesSidebar([parent]);
  view.agentList = rendered.view;
  view.agentRows = rendered.view.rows(rendered.theme, false, ["space"]);
  host.spaces = () => [{ id: "space", active: true, tabs: [{ id: parent.tab, active: true }] }];
  const selected = [];
  view.agentList.openSessionTarget = async target => selected.push(target.pane);
  await view.navigateSession(1);
  await view.navigateSession(-1);
  assert.deepEqual(selected, [parent.pane, parent.pane]);
});

test("closing a Herdr tab removes its conversation immediately even while API history remains cached", async () => {
  const list = [
    { ...agent("first", "idle", 1), title: "OC | Herdr Pixel HQ" },
    { ...agent("grok", "idle", 2), title: "OC | Grok Bot" },
  ];
  const { view, theme } = await sidebar(list);
  view.openCode.cache.set(JSON.stringify([null, "/work/bills-of-materials"]), { sessions: [
    { id: "ses_herdr", title: "Herdr Pixel HQ", status: "idle", helpers: 0, since: null },
    { id: "ses_grok", title: "Grok Bot", status: "idle", helpers: 0, since: null },
  ] });
  const render = () => identifiers([...view.rows(theme, false, ["space"]).get("space").values()].flat());
  assert.ok(render().includes("opencode-session-space-ses_grok"));
  list.pop();
  assert.ok(!render().includes("opencode-session-space-ses_grok"));
  assert.equal(view.spaceSummary("space").count, 1);
  assert.equal([...view.sessionTargets("space").values()].flat().length, 1);
  list.pop();
  assert.deepEqual(render(), []);
  assert.equal([...view.sessionTargets("space").values()].flat().length, 0);
});

test("session navigation includes shell tabs in row order and wraps to saved conversations", async () => {
  const { view, host, commands } = await spacesSidebar();
  const selected = [];
  view.agentRows = new Map([["space", new Map([["agent-tab", [element()]], [null, [element()]]])]]);
  view.agentList.sessionTargets = () => new Map([
    ["agent-tab", [{ kind: "terminal", pane: "agent-pane", focused: true }]],
    [null, [{ kind: "conversation", session: { id: "ses_saved" }, focused: false }]],
  ]);
  view.agentList.openSessionTarget = async target => selected.push(target.session.id);
  host.spaces = () => [{ id: "space", active: true, tabs: [
    { id: "agent-tab", active: true }, { id: "shell-tab", name: "zsh" },
  ] }];
  await view.navigateSession(1);
  assert.equal(commands[0][0], "tab.select");
  assert.equal(commands[0][1].id, "shell-tab");
  await view.navigateSession(-1);
  assert.deepEqual(selected, ["ses_saved"]);
});

test("numbered shortcuts sit above avatar right edges across spaces without numbering helpers", async () => {
  const parent = agent("parent", "working", 1);
  const other = { ...agent("other", "idle", 2), space: "other" };
  const helper = { address: "child", parent: "parent", state: "live", status: "working", name: "Helper" };
  const rendered = await sidebar([parent, other], [helper]);
  const { view, host, commands } = await spacesSidebar([parent, other]);
  const workspaces = [
    { id: "space", name: "Home", active: true, tabs: [{ id: parent.tab, active: true }, { id: "shell", name: "Shell" }] },
    { id: "other", name: "Other", tabs: [{ id: other.tab }] },
  ];
  host.spaces = () => workspaces;
  host.layout = () => ({ id: "sidebar", size: { px: 365 } });
  host.machines = () => [];
  Object.assign(view, { agentList: rendered.view, machines: [], reconnecting: {}, order: [], folded: new Set(), git: {} });
  view.grouped(rendered.theme, false);
  const rows = [...view.preparedSessions.values()].flat();
  const parentRow = rows.find(row => row.identifier === "agent-parent");
  const shellRow = rows.find(row => row.identifier === "space-tab-shell");
  const otherRow = rows.find(row => row.identifier === "agent-other");
  assert.equal(parentRow.nodes.at(-1).nodes.at(-1).nodes[0], "1");
  assert.equal(shellRow.nodes.at(-1).nodes.at(-1).nodes[0], "2");
  assert.equal(otherRow.nodes.at(-1).nodes.at(-1).nodes[0], "3");
  for (const row of [parentRow, shellRow, otherRow]) {
    const badge = row.nodes.at(-1);
    assert.equal(badge.position, "absolute", "badge does not consume title or duration space");
    assert.equal(badge.left, 43, "cloud sits at the avatar's upper-right");
    assert.equal(badge.top, -4);
    assert.equal(badge.width, 14);
    assert.equal(badge.nodes.length, 2, "smooth cloud artwork and the unchanged readable digit");
    assert.equal(badge.nodes.at(-1).textSize, 9, "digits retain the sidebar's fixed scale");
    assert.equal(badge.nodes.at(-1).fontFamily, "Menlo");
    assert.equal(badge.nodes.at(-1).fontWeight, 700);
    assert.equal(badge.nodes[0].source, "mods/night-owl-spaces/number-cloud.svg");
    assert.equal(badge.nodes[0].width, 14, "smoothing does not enlarge the cloud");
  }
  const cloud = await readFile(new URL("./number-cloud.svg", import.meta.url), "utf8");
  assert.match(cloud, /viewBox="0 0 18 14"/);
  assert.match(cloud, /<path[^>]*d="[^"]*H[^"]*Q/, "steps remain, with softened corners");
  assert.doesNotMatch(cloud, /<path[^>]*d="[^"]*C/, "large rounded lobes do not replace the pixel silhouette");
  assert.match(cloud, /fill="#e6f1fa"/, "cloud keeps its icy face");
  assert.match(cloud, /fill="#507aa5"/, "cloud keeps its blue bottom shadow");
  assert.ok(identifiers([parentRow]).includes("agent-icon-parent"), "avatar remains intact");
  assert.equal(identifiers([rows.find(row => row.identifier === "helper-parent-child")])
    .filter(id => id.startsWith("session-shortcut-")).length, 0);

  view.foldedSpaces.add("other");
  await view.selectSession(3);
  assert.deepEqual(JSON.parse(JSON.stringify(commands.at(-1))), ["space.select", { id: "other" }]);
  assert.equal(rendered.commands.at(-1)[0], "pane.focus");
  assert.equal(rendered.commands.at(-1)[1].pane, other.pane);
  await view.selectSession(2);
  assert.deepEqual(JSON.parse(JSON.stringify(commands.slice(-2))), [
    ["space.select", { id: "space" }], ["tab.select", { id: "shell" }],
  ]);

  parent.focused = true;
  parent.status = "blocked";
  view.grouped(rendered.theme, false);
  assert.deepEqual(Array.from(view.quickSessions, target => target.pane ?? target.tab), [parent.pane, "shell", other.pane]);
  workspaces[0].tabs.pop();
  await view.selectSession(2);
  assert.equal(rendered.commands.at(-1)[1].pane, other.pane, "closed shell is removed before resolving a shortcut");
});

test("the first ten sessions receive shortcuts in 1–9 then 0 order and unused numbers do nothing", async () => {
  const { view, host, commands } = await spacesSidebar();
  const workspace = { id: "space", name: "Home", tabs: Array.from({ length: 11 }, (_, i) => ({ id: `shell-${i + 1}`, name: "Shell" })) };
  host.spaces = () => [workspace];
  host.layout = () => ({ id: "sidebar", size: { px: 365 } });
  host.machines = () => [];
  Object.assign(view, { machines: [], reconnecting: {}, order: [], folded: new Set(), git: {} });
  view.agentList.rows = () => new Map();
  view.grouped({ foreground: "#d6deeb", dim: "#7e93a8" }, false);
  assert.equal(view.quickSessions.length, 10);
  assert.deepEqual(Array.from(identifiers(view.preparedSessions.get("space"))).filter(id => id.startsWith("session-shortcut-")),
    Array.from({ length: 10 }, (_, i) => `session-shortcut-${(i + 1) % 10}`));
  const tenth = view.preparedSessions.get("space").find(row => row.identifier === "space-tab-shell-10");
  assert.equal(tenth.nodes.at(-1).nodes.at(-1).nodes[0], "0");
  assert.equal(tenth.nodes.at(-1).tip, "Option+0 · Jump to session");
  await view.selectSession(0);
  assert.deepEqual(JSON.parse(JSON.stringify(commands.at(-1))), ["tab.select", { id: "shell-10" }]);
  commands.length = 0;
  workspace.tabs.splice(1);
  await view.selectSession(9);
  await view.selectSession(0);
  assert.deepEqual(commands, []);
});
