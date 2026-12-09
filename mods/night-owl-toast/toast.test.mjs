import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

function element(kind = "div") {
  const data = { kind, style: {}, kids: [], events: {} };
  const node = new Proxy(data, { get(target, key) {
    if (key in target) return target[key];
    if (key === "child") return child => { target.kids.push(child); return node; };
    if (key === "children") return children => { target.kids.push(...children); return node; };
    if (key === "when") return (condition, apply) => { if (condition) apply(node); return node; };
    if (key === "on_click") return click => { target.events.click = click; return node; };
    return value => { target.style[key] = value ?? true; return node; };
  } });
  return node;
}

function nodes(node) {
  return typeof node === "object" && node !== null ? [node, ...node.kids.flatMap(nodes)] : [];
}

function text(node) {
  return typeof node === "string" ? node : node.kids.map(text).join("\n");
}

async function notification(properties, { sessions = [], agents = [], avatarAssignments = null } = {}) {
  const palette = JSON.parse(await readFile(new URL("../../themes/night-owl.json", import.meta.url), "utf8"));
  const events = [], context = vm.createContext({});
  const module = new vm.SourceTextModule(await readFile(new URL("./main.js", import.meta.url), "utf8"), { context });
  await module.link(async name => {
    if (name === "./avatars.js") {
      return new vm.SourceTextModule(await readFile(new URL("./avatars.js", import.meta.url), "utf8"), { context });
    }
    const values = name === "gpui-kit" ? {
      View: class {}, div: () => element(),
      image: source => { const node = element("image"); node.style.source = source; return node; },
    } : name === "gpui-base" ? { h_flex: () => element(), v_flex: () => element() } : {
      props: () => properties,
      shared: key => key === "pixel-hq.sessions.v1" ? sessions
        : key === "pixel-hq.opencode-space-avatars" ? avatarAssignments : null,
      checking: () => false,
      setShared: (key, value) => events.push(["shared", key, value]),
      agents: () => agents,
      theme: () => ({ background: palette.background, foreground: palette.foreground }),
      run: (command, args) => events.push(["run", command, args]),
      closeOverlay: overlay => events.push(["close", overlay]),
    };
    return new vm.SyntheticModule(Object.keys(values), function() {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value);
    }, { context });
  });
  await module.evaluate();
  const view = new module.namespace.default();
  return { render: () => view.render(), events, palette };
}

test("Pixel HQ selects Night Owl notifications with distinct severity colors", async () => {
  const layout = JSON.parse(await readFile(new URL("../../layouts/night-owl-pixel.json", import.meta.url), "utf8"));
  assert.equal(layout.toast, "night-owl-toast");
  for (const [level, color] of [["info", "#82aaff"], ["success", "#addb67"], ["warning", "#ffeb95"], ["error", "#ff5370"]]) {
    const { render, palette } = await notification({ title: "Build status", body: "Ready", level });
    const tree = render();
    assert.equal(tree.style.bg, "#10162a");
    assert.equal(tree.style.border_color, color);
    assert.equal(tree.style.border_2, true);
    const inset = nodes(tree).find(node => node.style.id === "toast-inset");
    assert.equal(inset.style.border_1, true);
    assert.equal(inset.style.border_color,
      { info: "#0e2946", success: "#1c3029", warning: "#362f24", error: "#3a2031" }[level]);
    assert.equal(nodes(tree).find(node => node.style.id === "toast-level").style.bg, color);
    assert.ok(nodes(tree).some(node => node.kids.includes("Build status") && node.style.text_color === palette.foreground));
    assert.ok(nodes(tree).some(node => node.kids.includes("Ready") && node.style.text_color === "#b8bfd9"));
  }
});

test("agent notifications resolve the sidebar session name from their live click target", async () => {
  const session = {
    terminal: "t12f", pane: "pane-weather", tab: "tab-weather",
    title: "Weather refresh frequency", spaceName: "pixel-hq",
  };
  const agent = { address: "t12f", pane: "pane-weather", tab: "tab-weather", program: { name: "OpenCode" } };
  for (const action of [
    { name: "agent.focus", args: { terminal: "t12f" } },
    { name: "pane.focus", args: { terminal: "t12f" } },
    { name: "pane.focus", args: { pane: "pane-weather" } },
    { name: "tab.select", args: { id: "tab-weather" } },
  ]) {
    const { render, events } = await notification({
      title: "2", body: "Waiting for your input", action, overlay: "session-toast",
    }, { sessions: [session], agents: [agent] });
    const tree = render();
    const header = nodes(tree).find(node => node.kids.includes("Weather refresh frequency · pixel-hq"));
    assert.ok(header, "session comes before space without the redundant agent name");
    assert.equal(header.style.text_size, 12);
    assert.equal(header.style.text_color, "#d6deeb");
    assert.equal(header.style.font_semibold, true);
    const content = nodes(tree).find(node => node.kids.includes(header));
    assert.equal(content.kids.length, 2, "notification contains only a header and message row");
    const message = nodes(tree).find(node => node.kids.includes("Waiting for your input"));
    assert.equal(message.style.text_size, 12);
    assert.ok(!message.style.font_semibold);
    assert.equal(message.style.text_color, "#b8bfd9");
    assert.ok(nodes(tree).some(node => node.style.id === "toast-session-avatar"));
    assert.ok(!nodes(tree).some(node => node.style.id === "toast-level"), "session avatar has no separate status badge");
    assert.ok(!text(tree).includes("OpenCode"));
    assert.ok(text(tree).includes("Waiting for your input"));
    assert.ok(!nodes(tree).some(node => node.kids.includes("2")));
    tree.events.click();
    assert.deepEqual(JSON.parse(JSON.stringify(events)), [["run", action.name, action.args], ["close", "session-toast"]]);
  }
});

test("missing, ambiguous or unrelated session targets preserve the original notification", async () => {
  const session = { terminal: "t12f", pane: "pane-weather", tab: "tab-weather", title: "Weather refresh frequency" };
  for (const { action, sessions, agents } of [
    { action: { name: "agent.focus", args: { terminal: "closed-terminal" } }, sessions: [session], agents: [] },
    { action: { name: "agent.focus", args: { terminal: "t12f" } }, sessions: [session], agents: [] },
    { action: { name: "terminal.kill", args: { terminal: "t12f" } }, sessions: [session], agents: [{ address: "t12f" }] },
    { action: { name: "tab.select", args: { id: "tab-weather" } }, sessions: [session, { ...session, terminal: "another" }], agents: [{ address: "t12f", tab: "tab-weather" }] },
  ]) {
    const { render } = await notification({ title: "Original event", body: "Original details", action }, { sessions, agents });
    assert.ok(text(render()).includes("Original event"));
    assert.ok(text(render()).includes("Original details"));
    assert.ok(!text(render()).includes("Weather refresh frequency"));
  }
});

test("clicking a notification runs its action before dismissal, or simply dismisses without an action", async () => {
  for (const action of [{ name: "space.select", args: { id: "work" } }, undefined]) {
    const { render, events } = await notification({ title: "Agent needs you", overlay: "toast-1", action });
    render().events.click();
    assert.deepEqual(JSON.parse(JSON.stringify(events)), action
      ? [["run", "space.select", { id: "work" }], ["close", "toast-1"]]
      : [["close", "toast-1"]]);
  }
});

test("notifications preserve supplied icons and show full multiline content only in fit-height mode", async () => {
  for (const fitHeight of [false, true]) {
    const { render } = await notification({
      title: "Build finished", body: "First line\nSecond line", icon: "custom-icon.svg", fitHeight,
    });
    const tree = render(), rendered = nodes(tree);
    assert.equal(rendered.find(node => node.kind === "image").style.source, "custom-icon.svg");
    assert.ok(!rendered.some(node => node.style.id === "toast-level"), "provided icons replace the level dot");
    assert.equal(text(tree).includes("Second line"), fitHeight);
    assert.equal(Boolean(tree.style.w_full), fitHeight);
    assert.equal(Boolean(tree.style.size_full), !fitHeight);
    assert.equal(tree.style.p, 4);
    const inset = rendered.find(node => node.style.id === "toast-inset");
    assert.equal(inset.style.px, 10);
    assert.equal(rendered.find(node => node.style.id === "toast-content").style.gap, 5);
    if (fitHeight) {
      assert.equal(tree.style.min_h, 70);
      assert.equal(inset.style.min_h, 58);
      assert.equal(inset.style.py, 8);
    }
  }
});

test("session notifications reuse the sidebar avatar species without an extra status badge or app icon", async () => {
  assert.equal(
    await readFile(new URL("./avatars.js", import.meta.url), "utf8"),
    await readFile(new URL("../night-owl-spaces/avatars.js", import.meta.url), "utf8"),
    "the sidebar owns the avatar artwork; toast carries an identical sandbox-local copy",
  );
  const { render, events } = await notification({
    title: "2", body: "Ready for review", icon: "app.svg",
    action: { name: "agent.focus", args: { terminal: "weather" } },
  }, {
    sessions: [{ terminal: "weather", space: "pixel", title: "Weather", spaceName: "pixel-hq" }],
    agents: [{ address: "weather", space: "pixel", status: "idle", program: { key: "opencode" } }],
    avatarAssignments: { spaces: { pixel: "sheep" }, next: 0 },
  });
  const rendered = nodes(render());
  const avatar = rendered.find(node => node.style.id === "toast-session-avatar");
  assert.ok(avatar);
  assert.equal(avatar.kids.length, 1, "only avatar artwork, with no badge or surrounding decoration");
  assert.ok(nodes(avatar).some(node => node.style.bg === "#F1E7D3"), "same sheep species assigned to the sidebar space");
  assert.ok(!nodes(avatar).some(node => node.style.loop));
  assert.ok(!rendered.some(node => node.kind === "image" || node.style.id === "toast-level"));
  assert.deepEqual(events, [], "rendering an assigned avatar leaves shared assignments unchanged");
});

test("machine-login notifications copy the validated command without running the action or dismissing", async () => {
  const { render, events } = await notification({
    title: "Connection", body: "build-1 needs login; run hc machine login build-1",
    overlay: "login-toast", action: { name: "space.select" },
  });
  const copy = nodes(render()).find(node => node.style.id === "toast-login-copy");
  copy.events.click({}, {
    stop_propagation: () => events.push(["stop"]),
    write_to_clipboard: command => events.push(["clipboard", command]),
    notify: () => events.push(["redraw"]),
  });
  assert.deepEqual(events, [["stop"], ["clipboard", "hc machine login build-1"], ["redraw"]]);
  assert.ok(text(render()).includes("Copied"));
  const mismatch = await notification({ title: "Message", body: "build-1 needs login; run hc machine login other" });
  assert.ok(!nodes(mismatch.render()).some(node => node.style.id === "toast-login-copy"));
});

test("notification portraits never show the sidebar laptop, loading indicator or status props", async () => {
  let portrait;
  for (const status of ["working", "blocked", "done", "idle"]) {
    const { render } = await notification({
      title: "2", body: "Sample notification",
      action: { name: "agent.focus", args: { terminal: "weather" } },
    }, {
      sessions: [{ terminal: "weather", space: "pixel", title: "Weather", spaceName: "pixel-hq" }],
      agents: [{ address: "weather", space: "pixel", status, program: { key: "opencode" } }],
      avatarAssignments: { spaces: { pixel: "sheep" }, next: 0 },
    });
    const avatar = nodes(render()).find(node => node.style.id === "toast-session-avatar");
    assert.ok(!nodes(avatar).some(node => node.style.tooltip === "Working"), "no working indicator beside the character");
    assert.ok(!nodes(avatar).some(node => node.style.frames), "no animated loading ring");
    assert.ok(!nodes(avatar).some(node => node.style.bg === "#c9ced6"), "no laptop covering the character");
    assert.ok(!nodes(avatar).some(node => node.style.bg === "#8C4A33"), "no company-badge decoration");
    assert.equal(avatar.kids[0].style.w, 25, "portrait bounds contain only the character, not its desk-prop lane");
    if (portrait) assert.deepEqual(avatar, portrait, "notification portrait is independent of working/blocked/done/idle");
    portrait = avatar;
  }
});

test("native event titles remain the message when Herdr's body only repeats space and tab identity", async () => {
  for (const eventTitle of ["OpenCode finished", "OpenCode needs you"]) {
    const { render } = await notification({
      title: eventTitle,
      body: "bills-of-lading-florida / BOL FL Review",
      action: { name: "agent.focus", args: { terminal: "bol" } },
    }, {
      sessions: [{ terminal: "bol", title: "FL BOL Review", spaceName: "bills-of-lading-florida" }],
      agents: [{ address: "bol", tab_name: "BOL FL Review", space_name: "bills-of-lading-florida", status: "idle", program: { key: "opencode" } }],
    });
    const content = nodes(render()).find(node => node.style.id === "toast-content");
    assert.deepEqual(content.kids.map(text), [
      "FL BOL Review · bills-of-lading-florida",
      eventTitle,
    ], "original event wording is preserved even after the agent is idle");
  }
});
