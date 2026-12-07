import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

function element(kind = "div") {
  const data = { kind, style: {}, kids: [], events: {} };
  const node = new Proxy(data, { get(target, key) {
    if (key in target) return target[key];
    if (key === "child") return child => { target.kids.push(child); return node; };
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

async function notification(properties) {
  const palette = JSON.parse(await readFile(new URL("../../themes/night-owl.json", import.meta.url), "utf8"));
  const events = [], context = vm.createContext({});
  const module = new vm.SourceTextModule(await readFile(new URL("./main.js", import.meta.url), "utf8"), { context });
  await module.link(name => {
    const values = name === "gpui-kit" ? {
      View: class {}, div: () => element(),
      image: source => { const node = element("image"); node.style.source = source; return node; },
    } : name === "gpui-base" ? { h_flex: () => element(), v_flex: () => element() } : {
      props: () => properties,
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
    assert.equal(tree.style.bg, palette.background);
    assert.equal(tree.style.border_color, palette.ansi[4]);
    assert.equal(tree.style.border_2, true);
    assert.equal(nodes(tree).find(node => node.style.id === "toast-level").style.bg, color);
    assert.ok(nodes(tree).some(node => node.kids.includes("Build status") && node.style.text_color === palette.foreground));
    assert.ok(nodes(tree).some(node => node.kids.includes("Ready") && node.style.text_color === "#7e93a8"));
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
  }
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
