import assert from "node:assert/strict";
import { test } from "node:test";
import { attachHelpers } from "./helpers.js";

function terminal() {
  let route = { type: "session", sessionID: "parent" };
  let receive;
  const sessions = new Map([
    ["parent", { id: "parent" }],
    ["other", { id: "other" }],
  ]);
  const statuses = new Map();
  const counts = [];
  const api = {
    ui: { router: { current: () => route } },
    data: {
      listen: callback => { receive = callback; return () => {}; },
      session: {
        get: id => sessions.get(id),
        family: () => [...sessions.keys()],
        status: id => statuses.get(id) ?? "idle",
      },
    },
  };
  return {
    api, counts,
    start: () => attachHelpers(api, async count => { counts.push(count); }),
    event(type, data) { receive({ details: { type, data } }); },
    add(id, parentID) { sessions.set(id, { id, parentID }); },
    running(id) { statuses.set(id, "running"); },
    navigate(id) { route = id ? { type: "session", sessionID: id } : { type: "home" }; },
  };
}

test("two child sessions count up and clear on completion", async () => {
  const view = terminal();
  const bridge = view.start();
  view.event("session.created", { sessionID: "a", parentID: "parent" });
  view.event("session.execution.started", { sessionID: "a" });
  await bridge.sync();
  assert.equal(view.counts.at(-1), 1);
  view.event("session.created", { sessionID: "b", parentID: "parent" });
  view.event("session.execution.started", { sessionID: "b" });
  await bridge.sync();
  assert.equal(view.counts.at(-1), 2);
  view.event("session.execution.succeeded", { sessionID: "a" });
  await bridge.sync();
  assert.equal(view.counts.at(-1), 1);
  view.event("session.execution.interrupted", { sessionID: "b" });
  await bridge.sync();
  assert.equal(view.counts.at(-1), 0);
  await bridge.close();
});

test("counts descendants, excludes unrelated sessions, and follows selection", async () => {
  const view = terminal();
  view.add("child", "parent");
  view.add("grandchild", "child");
  view.add("unrelated", "other");
  for (const id of ["parent", "child", "grandchild", "unrelated"]) view.running(id);
  const bridge = view.start();
  await bridge.sync();
  assert.equal(view.counts.at(-1), 2);
  view.navigate("child");
  await bridge.sync();
  assert.equal(view.counts.at(-1), 2);
  view.navigate("other");
  await bridge.sync();
  assert.equal(view.counts.at(-1), 1);
  view.navigate();
  await bridge.sync();
  assert.equal(view.counts.at(-1), 0);
  await bridge.close();
});

test("deleted children and failed executions stop counting", async () => {
  const view = terminal();
  view.add("child", "parent");
  view.running("child");
  const bridge = view.start();
  await bridge.sync();
  view.event("session.deleted", { sessionID: "child" });
  await bridge.sync();
  assert.equal(view.counts.at(-1), 0);
  view.event("session.created", { sessionID: "new", parentID: "parent" });
  view.event("session.execution.started", { sessionID: "new" });
  await bridge.sync();
  view.event("session.execution.failed", { sessionID: "new" });
  await bridge.sync();
  assert.equal(view.counts.at(-1), 0);
  await bridge.close();
});

test("failed label delivery retries and cleanup clears stale helpers", async () => {
  const view = terminal();
  view.add("child", "parent");
  view.running("child");
  let fail = true;
  const counts = [];
  const bridge = attachHelpers(view.api, async count => {
    if (fail) { fail = false; throw new Error("temporarily disconnected"); }
    counts.push(count);
  });
  await bridge.sync();
  await bridge.sync();
  assert.equal(counts.at(-1), 1);
  await bridge.close();
  assert.equal(counts.at(-1), 0);
});
