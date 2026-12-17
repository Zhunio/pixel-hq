import assert from "node:assert/strict";
import { test } from "node:test";
import { NativeOpenCodeSessions, SESSION_LABEL, conversationScopes } from "./opencode-sessions.js";

const scope = { space: "space", directory: "/work", machine: null };
const root = { id: "ses_a", title: "First", location: { directory: "/work" }, time: { created: 1 } };

test("conversation discovery covers every tab directory rather than only the active checkout", () => {
  const space = { id: "space", folder: "/work/repo", tabs: [{ id: "main" }, { id: "tree", active: true }] };
  const panes = [{ tab: "main", cwd: "/work/repo" }, { tab: "tree", cwd: "/work/repo-feature" }];
  assert.deepEqual(conversationScopes([space], panes), [
    { space: "space", machine: null, directory: "/work/repo" },
    { space: "space", machine: null, directory: "/work/repo-feature" },
  ]);
});
function fixture() {
  const calls = [], commands = [], launches = [];
  let sessions = [root], jobs = [], fail = false;
  const io = {
    async exec(command, args, options) {
      calls.push({ command, args, options });
      if (fail) throw Error("offline");
      const path = args[2].split("?")[0];
      const data = path === "/api/session" ? { data: sessions, cursor: {} } :
        path === "/api/session/active" ? { data: { ses_child: { type: "running" } } } :
        path === "/api/experimental/job" ? { data: jobs } :
        path.startsWith("/api/session/") ? { data: sessions.find(session => path.endsWith(session.id)) } : { data: [] };
      return { code: 0, stdout: JSON.stringify(data) };
    },
    async hc(args) {
      if (args[0] === "run") launches.push(args);
      return { code: 0, stdout: JSON.stringify({ address: "t1", state: "live", argv: ["opencode", "--session", root.id],
        labels: { [SESSION_LABEL]: root.id } }) };
    },
    run: (...args) => commands.push(args),
  };
  return { model: new NativeOpenCodeSessions(io), io, calls, commands, launches,
    sessions(value) { sessions = value; }, jobs(value) { jobs = value; }, fail() { fail = true; } };
}

test("native discovery excludes child, archived and foreign roots and counts running descendants", async () => {
  const f = fixture();
  f.sessions([root, { ...root, id: "ses_child", parentID: root.id },
    { ...root, id: "ses_foreign", location: { directory: "/other" } },
    { ...root, id: "ses_archived", time: { archived: 2 } }]);
  await f.model.refresh(scope, 1000);
  assert.deepEqual(f.model.list(scope).sessions.map(session => [session.id, session.children.map(child => child.id)]),
    [["ses_a", ["ses_child"]]]);
  assert.ok(f.calls[0].args[2].includes("directory=%2Fwork"));
  assert.equal(f.calls[0].options.on, null);
});

test("running shell jobs count toward their conversation and clear on refresh", async () => {
  const f = fixture();
  f.sessions([root, { ...root, id: "ses_child", parentID: root.id }, { ...root, id: "ses_other" }]);
  f.jobs([
    { sessionID: root.id, kind: "shell", status: "running", shellID: "sh_main", title: "python3 - <<'PY'\n  import errno\r\nPY" },
    { sessionID: "ses_child", kind: "shell", status: "running", shellID: "sh_nested" },
    { sessionID: root.id, kind: "shell", status: "completed", shellID: "sh_finished" },
    { sessionID: root.id, kind: "subagent", status: "running" },
    { sessionID: "ses_other", kind: "shell", status: "running", shellID: "sh_other" },
  ]);
  await f.model.refresh(scope, 1000);
  assert.equal(f.model.list(scope).sessions[0].children.find(child => child.id === "sh_main").title,
    "python3 - <<'PY' import errno PY");
  const shells = () => f.model.list(scope).sessions.map(session =>
    [session.id, session.children.filter(child => child.kind === "shell").map(child => child.id)]);
  assert.deepEqual(shells(), [["ses_a", ["sh_main", "sh_nested"]], ["ses_other", ["sh_other"]]]);
  f.jobs([]);
  await f.model.refresh(scope, 31000);
  assert.deepEqual(shells(), [["ses_a", []], ["ses_other", []]]);
});

test("opening a subagent peeks at the existing child session and reuses the same terminal", async () => {
  const f = fixture();
  const host = { address: "parent" };
  f.sessions([root, { ...root, id: "ses_child", parentID: root.id }, { ...root, id: "ses_other" }]);
  await Promise.all([f.model.openChild(scope, host, root.id, "ses_child"), f.model.openChild(scope, host, root.id, "ses_child")]);
  await f.model.openChild(scope, host, root.id, "ses_child");
  assert.equal(f.launches.length, 1);
  assert.deepEqual(f.launches[0].slice(-4), ["--", "opencode", "--session", "ses_child"]);
  assert.equal(f.launches[0][f.launches[0].indexOf("--parent") + 1], host.address);
  assert.deepEqual(f.commands, [["terminal.peek", { terminal: "t1" }], ["terminal.peek", { terminal: "t1" }]]);
  await assert.rejects(f.model.openChild(scope, host, root.id, "ses_other"), /no longer in this conversation/);
});

test("the ten-second refresh discovers new sessions, coalesces concurrent refreshes and isolates machine caches", async () => {
  const f = fixture();
  await Promise.all([f.model.refresh(scope, 1000), f.model.refresh(scope, 1000)]);
  assert.equal(f.calls.filter(call => call.args[2].startsWith("/api/session?")).length, 1);
  f.sessions([root, { ...root, id: "ses_b", time: { created: 2 } }]);
  assert.equal(await f.model.refresh(scope, 10999), false);
  assert.equal(await f.model.refresh(scope, 11000), true);
  assert.deepEqual(f.model.list(scope).sessions.map(session => session.id), ["ses_a", "ses_b"]);
  assert.equal(f.model.list({ ...scope, machine: "remote" }), undefined);
});

test("a click launches one real labeled tab, duplicate clicks coalesce, and subsequent clicks reuse it", async () => {
  const f = fixture();
  await Promise.all([f.model.open(scope, root, []), f.model.open(scope, root, [])]);
  assert.equal(f.launches.length, 1);
  assert.deepEqual(f.launches[0].slice(-4), ["--", "opencode", "--session", "ses_a"]);
  assert.ok(f.launches[0].includes("herdr.space=space"));
  await f.model.open(scope, root, []);
  f.model.focusPending([]);
  assert.ok(!f.commands.some(([command]) => command === "pane.focus"));
  f.model.focusPending([{ terminal: "t1" }]);
  assert.equal(f.launches.length, 1);
  assert.deepEqual(f.commands.at(-1), ["pane.focus", { terminal: "t1" }]);
});

test("existing hosts reuse only within the correct space and machine; foreign or deleted IDs never launch", async () => {
  const f = fixture();
  const terminal = { address: "t2", state: "live", program: { key: "opencode" },
    records: { ses_a: { app: "opencode", title: "First" } }, labels: { "herdr.space": "space" } };
  await f.model.open(scope, root, [terminal]);
  assert.equal(f.launches.length, 0);
  assert.equal(f.model.host({ ...scope, space: "other" }, root, [terminal]), undefined);
  assert.equal(f.model.host({ ...scope, machine: "remote" }, root, [terminal]), undefined);
  f.sessions([]);
  await assert.rejects(f.model.open(scope, root, []));
  assert.equal(f.launches.length, 0);
});

test("discovery/launch failure falls back without creating tabs or losing the last metadata", async () => {
  const f = fixture();
  await f.model.refresh(scope, 1000);
  f.fail();
  await f.model.refresh(scope, 31000);
  assert.equal(f.model.list(scope).error, true);
  assert.equal(f.model.list(scope).sessions[0].id, "ses_a");
  await assert.rejects(f.model.open(scope, root, []));
  assert.equal(f.launches.length, 0);
});

test("space scope follows the active pane directory without borrowing another space's folder", () => {
  assert.deepEqual(conversationScopes([{ id: "a", machine: "remote", folder: "/old", tabs: [{ id: "tab", active: true }] }],
    [{ tab: "tab", cwd: "/new" }, { tab: "elsewhere", cwd: "/foreign" }]),
  [{ space: "a", machine: "remote", directory: "/new" }]);
});

test("native pagination follows encoded cursors, permission/form states and oldest-first display order", async () => {
  const f = fixture();
  f.io.exec = async (_command, args) => {
    const path = args[2];
    const data = path.includes("cursor=") ? { data: [root], cursor: {} } :
      path.startsWith("/api/session?") ? { data: [{ ...root, id: "ses_b", time: { created: 2 } }], cursor: { next: "opaque/+=" } } :
      path === "/api/session/active" ? { data: { ses_b: { type: "running" } } } :
      path.startsWith("/api/form?") ? { data: [{ sessionID: "ses_b" }] } : { data: [{ sessionID: "ses_a" }] };
    if (path.includes("cursor=")) assert.ok(path.includes("opaque%2F%2B%3D"));
    return { code: 0, stdout: JSON.stringify(data) };
  };
  await f.model.refresh(scope);
  assert.deepEqual(f.model.list(scope).sessions.map(session => [session.id, session.status]),
    [["ses_a", "blocked"], ["ses_b", "blocked"]]);
  assert.equal(f.model.list(scope).partial, false);
});

test("remote launches target the real machine with local space labels, never the local core space", async () => {
  const f = fixture();
  await f.model.open({ ...scope, machine: "remote", space: "remote/space" }, root, []);
  assert.ok(f.launches[0].includes("remote"));
  assert.ok(f.launches[0].includes("herdr.space=space"));
  assert.equal(f.calls[0].options.on, "remote");
});

test("native core records identify an existing host even when the UI terminal summary omits records", async () => {
  const f = fixture();
  const host = { address: "t2", state: "live", title: "OC | First", program: { key: "opencode" },
    labels: { "herdr.space": "space" } };
  let reads = 0;
  f.io.hc = async () => {
    reads++;
    return { code: 0, stdout: JSON.stringify({ records: { ses_a: { app: "opencode", title: "First" } },
      screen: "discarded terminal content", labels: host.labels }) };
  };
  await f.model.refreshHosts(scope, [host]);
  await f.model.refreshHosts(scope, [host]);
  assert.equal(reads, 1);
  assert.equal(f.model.host(scope, root, [host]).address, "t2");
  assert.equal(f.model.hosts.get("t2").screen, undefined);
  await f.model.open(scope, root, [host]);
  assert.deepEqual(f.commands.at(-1), ["pane.focus", { terminal: "t2" }]);
});
