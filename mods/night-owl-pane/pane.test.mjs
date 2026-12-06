import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

function element(asset) {
  const data = { kids: [], asset };
  let node;
  node = new Proxy(data, { get(target, key) {
    if (key in target) return target[key];
    if (key === "id") return value => { target.id = value; return node; };
    if (key === "on_click") return handler => { target.click = handler; return node; };
    if (key === "child") return child => { target.kids.push(child); return node; };
    if (key === "children") return children => { target.kids.push(...children); return node; };
    if (key === "when") return (condition, apply) => { if (condition) apply(node); return node; };
    if (["size", "line_height", "frames", "overflow_hidden", "overflow_x_scroll", "truncate", "flex_none", "tooltip", "spin", "left", "top", "text_color", "bg"].includes(key))
      return (...args) => { target[`style_${key}`] = args; return node; };
    return () => node;
  } });
  return node;
}

function nodes(node) {
  return [node, ...(node?.kids ?? []).flatMap(nodes)];
}
function text(node) {
  return nodes(node).filter(value => typeof value === "string");
}

async function header(program, status, blockedColor = "#ff5370") {
  const pane = { pane: "pane-target", terminal: "t42", program, status, cwd: "/home/me/project" };
  const stored = new Map(), commands = [], copies = [], writes = [], tasks = [];
  const context = vm.createContext({});
  const host = {
    panes: () => [pane], props: () => ({ pane: "pane-target" }),
    run: (command, args) => commands.push({ command, args }),
    theme: () => ({ ...Object.fromEntries(
      ["raised", "chrome", "surface", "hover", "foreground", "muted", "dim", "background", "border", "accent"]
        .map(key => [key, "#10293e"]),
    ), blocked: blockedColor }),
    home: () => "/home/me", appHome: () => "/config/herdr",
    layout: () => ({ content: { tab: "active", pane: { header: { position: "top" } } } }),
    shared: key => stored.get(key), setShared: (key, value) => stored.set(key, value),
    readTextFile: async () => null,
    writeTextFile: async (...args) => writes.push(args),
  };
  const cx = {
    notify() {}, stop_propagation() {},
    write_to_clipboard: value => copies.push(value),
    spawn: callback => tasks.push(callback(cx)),
    timer: { after() {}, every() { throw new Error("Animation must be native, not a redraw timer"); } },
  };
  const input = {
    new: () => ({
      on() {}, focus() {}, set_value(value) { this.current = value; },
      value() { return this.current; },
    }),
  };
  const cache = new Map();
  async function load(url) {
    if (cache.has(url.href)) return cache.get(url.href);
    const module = new vm.SourceTextModule(await readFile(url, "utf8"), { context, identifier: url.href });
    cache.set(url.href, module);
    await module.link(async (name, parent) => {
      if (name.startsWith(".")) return load(new URL(name, parent.identifier));
      const values = name === "herdr" ? host : name === "gpui-kit"
        ? { View: class {}, div: element, svg: element, image: element }
        : { h_flex: element, InputState: input, Input: { new: element } };
      return new vm.SyntheticModule(Object.keys(values), function () {
        for (const [key, value] of Object.entries(values)) this.setExport(key, value);
      }, { context });
    });
    return module;
  }
  const module = await load(new URL("./main.js", import.meta.url));
  await module.evaluate();
  const view = new module.namespace.default();
  view.init({}, cx);
  await Promise.all(tasks);
  return { view, pane, cx, stored, commands, copies, writes, tasks };
}

const opencode = { key: "opencode", name: "OpenCode", agent: true };

test("status badges match avatar working, needs-input, done and idle colors", async () => {
  const { view, pane, cx } = await header(opencode, "working");
  for (const [status, label, color] of [
    ["working", "TYPING", "#addb67"],
    ["blocked", "NEEDS YOU", "#ff5370"],
    ["done", "SHIPPED", "#addb67"],
    ["idle", "ON BREAK", "#10293e"],
  ]) {
    pane.status = status;
    const badge = nodes(view.render(cx)).find(node => node?.kids?.includes(label));
    assert.ok(badge, `missing badge for ${status}`);
    assert.deepEqual(badge.style_text_color, [color], `wrong badge color for ${status}`);
  }
});

test("the badge uses the tab-style eight-cell pixel ring within fixed bounds", async () => {
  const { view, cx } = await header(opencode, "working");
  const rendered = nodes(view.render(cx));
  const spinner = rendered.find(node => node?.style_size?.[0] === 14 && node?.kids?.length === 8);
  assert.ok(spinner, "working status must have the tab-style pixel ring");
  assert.deepEqual(spinner.style_overflow_hidden, []);
  assert.deepEqual(spinner.kids.map(cell => [cell.style_left[0], cell.style_top[0]]),
    [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10], [5, 10], [0, 10], [0, 5]]);
  for (const cell of spinner.kids) {
    assert.deepEqual(cell.style_size, [4]);
    assert.deepEqual(cell.style_overflow_hidden, []);
    for (const frame of cell.kids) {
      assert.deepEqual(frame.style_line_height, ["4px"]);
      assert.equal(frame.style_frames[1], 110);
      assert.equal(frame.style_frames[0].length, 8);
    }
  }
});

test("pane avatar exclamations and badge share the theme's blocked color", async () => {
  for (const color of ["#ff5370", "#123456"]) {
    const { view, cx } = await header(opencode, "blocked", color);
    const tree = view.render(cx);
    const badge = nodes(tree).find(node => node?.kids?.includes("NEEDS YOU"));
    assert.deepEqual(badge.style_text_color, [color]);
    const avatar = tree.kids[0];
    assert.equal(nodes(avatar).filter(node => node?.style_bg?.[0] === color).length, 2);
    assert.ok(!nodes(avatar).some(node => node?.style_bg?.[0] === "#F2C94C"));
  }
});

test("agent headers show the program, role, terminal, folder and current status", async () => {
  const { view, pane, cx } = await header(opencode, "working");
  for (const [status, label] of [
    ["working", "TYPING"], ["blocked", "NEEDS YOU"], ["done", "SHIPPED"], ["idle", "ON BREAK"],
  ]) {
    pane.status = status;
    const labels = text(view.render(cx));
    for (const expected of ["OpenCode", "PLATFORM ENGINEER", "t42", "~/project", label]) {
      assert.ok(labels.includes(expected), `missing ${expected} for ${status}`);
    }
  }
});

test("shell headers use the Terminal role without claiming an agent status", async () => {
  const { view, cx } = await header({ key: "zsh", name: "zsh", shell: true }, null);
  const labels = text(view.render(cx));
  assert.ok(labels.includes("zsh"));
  assert.ok(labels.includes("TERMINAL"));
  assert.ok(labels.includes("t42"));
  assert.ok(!labels.includes("ON BREAK"));
  assert.ok(!labels.includes("TYPING"));
});

test("pane headers show the full live branch in a horizontally scrollable location region", async () => {
  const { view, pane, cx } = await header(opencode, "working");
  pane.branch = "feat/dynamic-living-art-and-worktree-sidebar-polish";
  let rendered = nodes(view.render(cx));
  const location = rendered.find(node => node?.id === "pane-location-pane-target");
  const branch = rendered.find(node => node?.id === "pane-branch-pane-target");
  assert.deepEqual(location.style_overflow_x_scroll, []);
  assert.deepEqual(text(branch), ["🌿", "feat/dynamic-living-art-and-worktree-sidebar-polish"]);
  const label = branch.kids.find(node => node?.kids?.includes(pane.branch));
  assert.deepEqual(label.style_flex_none, []);
  assert.ok(!Object.hasOwn(label, "style_truncate"));
  assert.deepEqual(branch.style_tooltip, ["Git branch · feat/dynamic-living-art-and-worktree-sidebar-polish"]);

  pane.branch = "fix/new-checkout";
  assert.ok(text(view.render(cx)).includes("fix/new-checkout"), "branch follows the pane's current data");
  pane.branch = null;
  rendered = nodes(view.render(cx));
  assert.ok(!rendered.some(node => node?.id === "pane-branch-pane-target"));
  assert.ok(text(view.render(cx)).includes("~/project"), "non-Git folders keep their path");
});

test("copy and hover controls target their own pane rather than keyboard focus", async () => {
  const { view, cx, commands, copies } = await header(opencode, "idle");
  view.hovered = true;
  const rendered = nodes(view.render(cx));
  rendered.find(node => node?.id === "pt-pane-target").click({ click_count: 2 }, cx);
  assert.deepEqual(copies, ["t42"]);
  rendered.find(node => node?.id === "ph-r-pane-target").click({}, cx);
  rendered.find(node => node?.id === "ph-x-pane-target").click({}, cx);
  assert.deepEqual(JSON.parse(JSON.stringify(commands)), [
    { command: "pane.split", args: { direction: "right", pane: "pane-target" } },
    { command: "pane.close", args: { pane: "pane-target" } },
  ]);
});

test("custom header names persist separately from the original layout", async () => {
  const { view, cx, stored, writes, tasks } = await header(opencode, "idle");
  nodes(view.render(cx)).find(node => node?.id === "pn-pane-target").click({}, cx);
  view.input.set_value("API work");
  view.commit(cx);
  await Promise.all(tasks);
  assert.equal(stored.get("night-owl-pane.names")["pane-target"].name, "API work");
  assert.equal(writes[0][0], "/config/herdr/night-owl-pane-names.json");
  assert.equal(JSON.parse(writes[0][1])["pane-target"].name, "API work");
  assert.ok(text(view.render(cx)).includes("API work"));
});
