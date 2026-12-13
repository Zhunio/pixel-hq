import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const keys = JSON.parse(readFileSync(new URL("../../keys.json", import.meta.url)));
const source = readFileSync(new URL("./main.js", import.meta.url), "utf8")
  .replace(/^import .*;\n/gm, "")
  .replace("export default class Tabs", "globalThis.Tabs = class Tabs");

function windowWithHiddenSidebar() {
  const spaces = [
    { id: "work", active: true, tabs: [
      { id: "one", active: false }, { id: "two", active: true }, { id: "shell", active: false },
    ] },
    { id: "other", active: false, tabs: [{ id: "remote", active: true }] },
  ];
  const panes = [
    { tab: "one", pane: "p1", terminal: "t1", focused: false },
    { tab: "two", pane: "p2", terminal: "t2", focused: true },
    { tab: "two", pane: "shell-split", terminal: "shell", focused: false },
    { tab: "shell", pane: "p3", terminal: "t3", focused: false },
    { tab: "remote", pane: "p4", terminal: "t4", focused: false },
  ];
  const sessions = [
    { kind: "terminal", space: "work", tab: "one", pane: "p1", terminal: "t1" },
    { kind: "terminal", space: "work", tab: "two", pane: "p2", terminal: "t2" },
    { kind: "tab", space: "work", tab: "shell" },
    { kind: "terminal", space: "other", tab: "remote", pane: "p4", terminal: "t4" },
  ];
  const calls = [];
  const closed = [];
  const selectionAtDismissal = [];
  const sharedValues = new Map([["pixel-hq.sessions.v1", sessions]]);
  let deliver;
  const context = vm.createContext({
    View: class {}, ScrollHandle: { new: () => ({}) }, checking: () => false,
    spaces: () => spaces, panes: () => panes,
    agents: () => panes.filter(p => p.terminal !== "shell" && p.tab !== "shell")
      .map(p => ({ ...p, address: p.terminal, space: p.tab === "remote" ? "other" : "work" })),
    shared: key => sharedValues.get(key),
    setShared: (key, value) => sharedValues.set(key, value),
    closeOverlay: id => {
      closed.push(id);
      selectionAtDismissal.push({
        space: spaces.find(space => space.active)?.id,
        tab: spaces.find(space => space.active)?.tabs.find(tab => tab.active)?.id,
        pane: panes.find(pane => pane.focused)?.pane,
      });
    },
    nextCommand: () => new Promise(resolve => { deliver = resolve; }),
    run: (command, args) => {
      calls.push([command, args]);
      if (command === "space.select") spaces.forEach(s => { s.active = s.id === args.id; });
      if (command === "tab.select") spaces.flatMap(s => s.tabs)
        .forEach(t => { t.active = t.id === args.id; });
      if (command === "pane.focus") panes.forEach(p => { p.focused = p.pane === args.pane; });
    },
  });
  vm.runInContext(source, context);
  const tabs = new context.Tabs();
  tabs.init({}, { spawn: fn => { void fn({ notify() {} }); } });
  return {
    spaces, panes, sessions, calls, closed, sharedValues, selectionAtDismissal,
    async press(key) {
      const command = keys["layout:night-owl-pixel"][key] ?? keys.global[key];
      assert.ok(command.startsWith("night-owl-pixel-tabs."),
        `${key} must reach the visible tab bar, not the hidden sidebar: ${command}`);
      deliver(command.slice("night-owl-pixel-tabs.".length));
      await new Promise(resolve => setImmediate(resolve));
    },
  };
}

test("previous and next session work with the sidebar hidden and a shell split open", async () => {
  const window = windowWithHiddenSidebar();
  await window.press("ctrl-[");
  assert.equal(window.calls.at(-1)[1].pane, "p1");
  await window.press("ctrl-]");
  assert.equal(window.calls.at(-1)[1].pane, "p2");
  await window.press("ctrl-]");
  assert.equal(window.calls.at(-1)[1].id, "shell");
  await window.press("ctrl-]");
  assert.equal(window.calls.at(-1)[1].pane, "p1");
});

test("number shortcuts can select a session in another space while the sidebar is hidden", async () => {
  const window = windowWithHiddenSidebar();
  await window.press("alt-4");
  assert.equal(window.spaces.find(s => s.active).id, "other");
  assert.equal(window.calls.at(-1)[1].pane, "p4");
});

test("closed sessions are ignored and new tabs remain navigable without a sidebar render", async () => {
  const window = windowWithHiddenSidebar();
  window.spaces[0].tabs = window.spaces[0].tabs.filter(t => t.id !== "one");
  window.spaces[0].tabs.push({ id: "new", active: false });
  await window.press("ctrl-[");
  assert.equal(window.calls.at(-1)[1].id, "new");
});

test("number shortcuts select the session before dismissing the picker", async () => {
  const window = windowWithHiddenSidebar();
  window.sharedValues.set("pixel-hq.picker.overlay", "open-picker");
  await window.press("alt-4");
  assert.deepEqual(window.closed, ["open-picker"]);
  assert.deepEqual(window.selectionAtDismissal, [{ space: "other", tab: "remote", pane: "p4" }]);
  assert.equal(window.sharedValues.get("pixel-hq.picker.overlay"), null);
  assert.equal(window.spaces.find(s => s.active).id, "other");
  assert.equal(window.calls.at(-1)[1].pane, "p4");
});

test("number shortcuts leave overlays alone when no picker is tracked", async () => {
  const window = windowWithHiddenSidebar();
  await window.press("alt-2");
  assert.deepEqual(window.closed, []);
  assert.equal(window.calls.at(-1)[1].pane, "p2");
});

test("unused numbers leave the picker open without navigating", async () => {
  const window = windowWithHiddenSidebar();
  window.sharedValues.set("pixel-hq.picker.overlay", "open-picker");
  await window.press("alt-0");
  assert.deepEqual(window.closed, []);
  assert.deepEqual(window.calls, []);
  assert.equal(window.sharedValues.get("pixel-hq.picker.overlay"), "open-picker");
});

test("Cmd+Shift+brackets keep the built-in tab navigation bindings", () => {
  assert.equal(keys.global["cmd-shift-["], "tab.prev");
  assert.equal(keys.global["cmd-shift-]"], "tab.next");
});
