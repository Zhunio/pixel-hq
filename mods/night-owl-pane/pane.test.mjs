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
    if (["size", "h", "gap", "rounded", "border_b", "border_color", "rounded_l", "rounded_r", "text_size", "line_height", "frames", "overflow_hidden", "overflow_x_scroll", "truncate", "flex_none", "tooltip", "spin", "left", "top", "text_color", "bg"].includes(key))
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
  const fontSettings = { font_size: 12 };
  const context = vm.createContext({});
  const host = {
    panes: () => [pane], props: () => ({ pane: "pane-target" }),
    run: (command, args) => commands.push({ command, args }),
    theme: () => ({ ...Object.fromEntries(
      ["raised", "chrome", "surface", "hover", "foreground", "muted", "dim", "background", "border", "accent"]
        .map(key => [key, "#10293e"]),
    ), blocked: blockedColor }),
    home: () => "/home/me", appHome: () => "/config/herdr",
    settings: () => fontSettings,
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
  return { view, pane, cx, stored, commands, copies, writes, tasks, fontSettings };
}

const opencode = { key: "opencode", name: "OpenCode", agent: true };

test("pane title stays 22px tall and moves 5px inside its host to preserve its screen position", async () => {
  for (const program of [{ key: "zsh", shell: true }, opencode]) {
    const { view, cx } = await header(program, "idle");
    assert.deepEqual(view.render(cx).style_h, [22]);
    assert.deepEqual(view.render(cx).style_top, [5]);
  }
});

test("pane titles have no lower border for shells or agents", async () => {
  for (const program of [{ key: "zsh", shell: true }, opencode, { key: "claude", agent: true }]) {
    const { view, cx } = await header(program, "idle");
    assert.equal(Object.hasOwn(view.render(cx), "style_border_b"), false);
  }
});

test("pane focus dot follows keyboard focus without changing its size or position", async () => {
  for (const program of [{ key: "zsh", shell: true }, opencode]) {
    const { view, pane, cx } = await header(program, "idle");
    for (const [focused, color] of [[true, "#7fdbca"], [false, "#00000000"], [true, "#7fdbca"]]) {
      pane.focused = focused;
      const rendered = view.render(cx);
      const dot = rendered.kids.find(node => node?.id === "pane-focus-pane-target");
      assert.ok(dot, "reserve the dot's space even when the pane is unfocused");
      assert.deepEqual(dot.style_bg, [color]);
      assert.deepEqual(dot.style_size, [6]);
      assert.deepEqual(dot.style_rounded, [3]);
      assert.equal(rendered.kids[rendered.kids.indexOf(dot) - 1].id, "pn-pane-target");
    }
  }
});

test("pixel layout disables the full-pane focus outline", async () => {
  const layout = JSON.parse(await readFile(new URL("../../layouts/night-owl-pixel.json", import.meta.url), "utf8"));
  const frames = [];
  const visit = node => {
    if (node.content?.pane) frames.push(node.content.pane);
    for (const child of node.children ?? []) visit(child);
  };
  visit(layout);
  assert.ok(frames.length > 0, "find the terminal pane frame");
  for (const frame of frames) assert.equal(frame.focus.width, 0);
});

test("all role badges use slate and white text without terminal IDs", async () => {
  for (const program of [
    { key: "zsh", name: "zsh", shell: true },
    opencode,
    { key: "claude", agent: true },
    { key: "codex", agent: true },
    { key: "hermes", agent: true },
    { key: "antigravity", agent: true },
    { key: "omp", agent: true },
    { key: "other-agent", agent: true },
  ]) {
    const { view, cx } = await header(program, "idle");
    const rendered = nodes(view.render(cx));
    const role = rendered.find(node => node?.id === "pr-pane-target");
    const roleColor = "#546E7A";
    assert.deepEqual(role.style_text_color, ["#ffffff"]);
    assert.ok(nodes(role).some(node => node?.style_bg?.[0] === roleColor));
    const tip = nodes(role).find(node => node?.asset === "mods/night-owl-pane/powerline-tip.svg");
    assert.ok(tip, "role badge has the same Powerline tip as the folder segment");
    assert.deepEqual(tip.style_text_color, [roleColor]);
    assert.deepEqual(tip.style_h, [18]);
    assert.ok(nodes(role).some(node => node?.style_rounded_l?.[0] === 9),
      "role badge starts with a rounded cap");
    assert.ok(!rendered.some(node => node?.id === "pt-pane-target"));
    assert.ok(!text(view.render(cx)).includes("t42"));
  }
});

test("shell pane badges match the session badge and use the program icon or terminal fallback", async () => {
  for (const program of [
    { key: "zsh", name: "zsh", shell: true },
    { key: "zsh", name: "zsh", shell: true, icon: "icons/zsh.svg", tint: true },
    { key: "zsh", name: "zsh", shell: true, icon: "icons/zsh.png" },
  ]) {
    const { view, cx } = await header(program, null);
    const badge = view.render(cx).kids[0];
    assert.deepEqual(badge.style_size, [22]);
    assert.deepEqual(badge.style_rounded, [5]);
    assert.deepEqual(badge.style_border_color, ["#5f7e97"]);
    assert.equal(badge.kids[0].asset, program.icon ?? "mods/workspace-chrome/terminal.svg");
    assert.deepEqual(badge.kids[0].style_size, [15]);
    assert.ok(!text(badge).includes(">_"));
  }
});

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

test("agent headers show the program, role, folder and current status", async () => {
  const { view, pane, cx } = await header(opencode, "working");
  for (const [status, label] of [
    ["working", "TYPING"], ["blocked", "NEEDS YOU"], ["done", "SHIPPED"], ["idle", "ON BREAK"],
  ]) {
    pane.status = status;
    const labels = text(view.render(cx));
    for (const expected of ["OpenCode", "PLATFORM ENGINEER", "\uf07b project", label]) {
      assert.ok(labels.includes(expected), `missing ${expected} for ${status}`);
    }
  }
});

test("shell headers keep folder and Git badges alongside the shell name and role", async () => {
  const { view, pane, cx } = await header({ key: "zsh", name: "zsh", shell: true }, null);
  pane.cwd = "/Users/zhunio/Development/pixel-hq";
  pane.branch = "main";
  const labels = text(view.render(cx));
  assert.ok(labels.includes("\uf07b pixel-hq"));
  assert.ok(labels.includes("\uf09b \ue0a0 main"));
  assert.ok(labels.includes("zsh"));
  assert.ok(labels.includes("\u{f0035}"));
  assert.ok(!labels.includes("TERMINAL"));
  assert.ok(!labels.includes("t42"));
  assert.ok(!labels.includes("ON BREAK"));
  assert.ok(!labels.includes("TYPING"));
});

test("a terminal header shows Working only while a foreground command runs", async () => {
  const shell = { key: "shell", name: "zsh", shell: true };
  const { view, pane, cx } = await header(shell, null);
  assert.ok(!text(view.render(cx)).includes("WORKING"));
  pane.program = { key: "program", name: "sleep", shell: false };
  assert.ok(text(view.render(cx)).includes("WORKING"));
  pane.program = shell;
  assert.ok(!text(view.render(cx)).includes("WORKING"));
});

test("directory and branch segments match the existing role tag size", async () => {
  const { view, pane, cx } = await header(opencode, "working");
  pane.branch = "main";
  const rendered = nodes(view.render(cx));
  const role = rendered.find(node => node?.id === "pr-pane-target");
  const context = rendered.find(node => node?.id === "pane-context-pane-target");
  const directory = context.kids[0];
  const branch = rendered.find(node => node?.id === "pane-branch-pane-target");
  assert.deepEqual(role.style_h, [18]);
  assert.deepEqual(directory.style_h, [18]);
  assert.deepEqual(branch.style_h, [18]);
  assert.deepEqual(context.style_text_size, [11]);
  assert.deepEqual(role.style_text_size, [11]);
});

test("changing terminal font size leaves pane titles, tags and tag heights unchanged", async () => {
  const { view, pane, cx, fontSettings } = await header(opencode, "working");
  pane.branch = "main";
  for (const [fontSize, titleSize, tagSize, tagHeight] of [
    [12, 12, 11, 18], [18, 12, 11, 18], [8, 12, 11, 18],
  ]) {
    fontSettings.font_size = fontSize;
    const rendered = nodes(view.render(cx));
    const byId = id => rendered.find(node => node?.id === id);
    assert.equal(byId("pn-pane-target").style_text_size[0], titleSize);
    assert.equal(byId("pane-context-pane-target").style_text_size[0], tagSize);
    for (const id of ["pr-pane-target"]) {
      assert.equal(byId(id).style_text_size[0], tagSize);
      assert.equal(byId(id).style_h[0], tagHeight);
    }
    assert.equal(byId("pane-branch-pane-target").style_h[0], tagHeight);
  }
});

test("outer Powerline ends are rounded while inner chevrons stay intact", async () => {
  const { view, pane, cx } = await header(opencode, "working");
  pane.branch = "main";
  const rendered = nodes(view.render(cx));
  const context = rendered.find(node => node?.id === "pane-context-pane-target");
  const directory = context.kids[0];
  const branch = rendered.find(node => node?.id === "pane-branch-pane-target");
  const role = rendered.find(node => node?.id === "pr-pane-target");
  assert.ok(nodes(role).some(node => node?.asset === "mods/night-owl-pane/powerline-tip.svg"));
  const location = rendered.find(node => node?.id === "pane-location-pane-target");
  assert.deepEqual(location.style_gap, [1], "role and directory use the same tight spacing as directory and branch");
  assert.equal(location.kids[0], role);
  assert.equal(location.kids[1], context);
  assert.equal(directory.kids[0].asset, "mods/night-owl-pane/powerline-notch.svg");
  assert.ok(!nodes(directory).some(node => Object.hasOwn(node ?? {}, "style_rounded_l")));
  assert.ok(nodes(directory).some(node => node?.asset === "mods/night-owl-pane/powerline-tip.svg"));
  assert.ok(nodes(branch).some(node => node?.asset === "mods/night-owl-pane/powerline-notch.svg"));
  assert.ok(nodes(branch).some(node => node?.style_rounded_r?.[0] === 9));
  assert.ok(!nodes(branch).some(node => node?.asset === "mods/night-owl-pane/powerline-tip.svg"));
});

test("folder and Git badges remain visible when switching between shell and agent", async () => {
  const shell = { key: "zsh", name: "zsh", shell: true };
  const { view, pane, cx } = await header(shell, null);
  pane.branch = "feat/long-branch-name-that-must-remain-readable";
  let tree = view.render(cx);
  assert.ok(nodes(tree).some(node => node?.id === "pane-context-pane-target"));
  pane.program = opencode;
  tree = view.render(cx);
  assert.ok(text(tree).includes(`\uf09b \ue0a0 ${pane.branch}`));
  const location = nodes(tree).find(node => node?.id === "pane-location-pane-target");
  assert.deepEqual(location.style_overflow_x_scroll, []);
  pane.cwd = "/home/me/Documents/";
  pane.branch = null;
  tree = view.render(cx);
  assert.ok(text(tree).includes("\uf07b Documents"));
  assert.ok(!nodes(tree).some(node => node?.style_bg?.[0] === "#ff5424"));
  pane.program = shell;
  assert.ok(nodes(view.render(cx)).some(node => node?.id === "pane-context-pane-target"));
});

test("agent headers style only their directory and Git branch as scrollable Powerline segments", async () => {
  const { view, pane, cx } = await header(opencode, "working");
  pane.branch = "feat/dynamic-living-art-and-worktree-sidebar-polish";
  let rendered = nodes(view.render(cx));
  const location = rendered.find(node => node?.id === "pane-location-pane-target");
  const branch = rendered.find(node => node?.id === "pane-branch-pane-target");
  assert.deepEqual(location.style_overflow_x_scroll, []);
  assert.deepEqual(text(branch), ["\uf09b \ue0a0 feat/dynamic-living-art-and-worktree-sidebar-polish"]);
  assert.deepEqual(branch.style_flex_none, []);
  assert.ok(!nodes(branch).some(node => Object.hasOwn(node ?? {}, "style_truncate")));
  assert.deepEqual(branch.style_tooltip, ["Git branch · feat/dynamic-living-art-and-worktree-sidebar-polish"]);
  const labels = text(view.render(cx));
  for (const label of ["OpenCode", "PLATFORM ENGINEER", "TYPING"]) {
    assert.ok(labels.includes(label));
  }
  const directory = nodes(view.render(cx)).find(node => node?.style_tooltip?.[0] === "/home/me/project");
  assert.deepEqual(text(directory), ["\uf07b project"]);

  pane.branch = "fix/new-checkout";
  assert.ok(text(view.render(cx)).includes("\uf09b \ue0a0 fix/new-checkout"), "branch follows the pane's current data");
  pane.branch = null;
  rendered = nodes(view.render(cx));
  assert.ok(!rendered.some(node => node?.id === "pane-branch-pane-target"));
  assert.ok(text(view.render(cx)).includes("\uf07b project"), "non-Git folders keep their directory segment");
});

test("hover controls target their own pane rather than keyboard focus", async () => {
  const { view, cx, commands, copies } = await header(opencode, "idle");
  view.hovered = true;
  const rendered = nodes(view.render(cx));
  rendered.find(node => node?.id === "ph-r-pane-target").click({}, cx);
  rendered.find(node => node?.id === "ph-x-pane-target").click({}, cx);
  assert.deepEqual(JSON.parse(JSON.stringify(commands)), [
    { command: "pane.split", args: { direction: "right", pane: "pane-target" } },
    { command: "pane.close", args: { pane: "pane-target" } },
  ]);
});

test("Powerline shell headers preserve pane-targeted hover controls", async () => {
  const { view, cx, commands, copies } = await header({ key: "zsh", name: "zsh", shell: true }, null);
  view.hovered = true;
  const rendered = nodes(view.render(cx));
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
