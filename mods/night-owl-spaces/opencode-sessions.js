// Native OpenCode API discovery and real core terminals. No OpenCode plugin.
export const SESSION_LABEL = "pixel-hq.opencode.session";
export const CHILD_VIEW_LABEL = "pixel-hq.opencode.child-view";
export const OPENCODE_REFRESH_MS = 10000;
const validID = id => typeof id === "string" && /^ses_[a-zA-Z0-9]+$/.test(id);
const keyOf = scope => JSON.stringify([scope.machine ?? null, scope.directory]);

export function conversationScopes(spaces, panes) {
  return spaces.flatMap(space => {
    const tabs = new Set((space.tabs ?? []).map(tab => tab.id));
    const directories = [...new Set(panes.filter(pane => tabs.has(pane.tab) && pane.cwd).map(pane => pane.cwd))];
    if (!directories.length) directories.push(space.folder);
    return directories.map(directory => ({ space: space.id, machine: space.machine ?? null, directory }));
  }).filter(scope => typeof scope.directory === "string" && scope.directory.length > 0);
}

export function hostSession(terminal, sessions) {
  const records = Object.entries(terminal?.records ?? {}).filter(([id, record]) =>
    record?.app === "opencode" && sessions.some(session => session.id === id));
  const titled = records.filter(([, record]) => terminal.title === record.title || terminal.title === `OC | ${record.title}`);
  if (titled.length === 1) return titled[0][0];
  if (records.length === 1) return records[0][0];
  const args = terminal?.foreground?.argv ?? terminal?.argv ?? [];
  const index = args.findIndex(arg => arg === "--session" || arg === "-s");
  return index >= 0 ? args[index + 1] : terminal?.labels?.[SESSION_LABEL];
}

export class NativeOpenCodeSessions {
  constructor(io) {
    this.io = io;
    this.cache = new Map();
    this.opening = new Map();
    this.launched = new Map();
    this.hosts = new Map();
  }

  async api(scope, path, params = []) {
    // Raw method/path requests do not apply CLI --param in this V2 build.
    const query = params.map(param => {
      const split = param.indexOf("=");
      return `${encodeURIComponent(param.slice(0, split))}=${encodeURIComponent(param.slice(split + 1))}`;
    }).join("&");
    const args = ["api", "get", path + (query ? `?${query}` : "")];
    const result = await this.io.exec("opencode", args, { cwd: scope.directory, on: scope.machine, timeout: 15000 });
    if (result.code !== 0) throw Error("OpenCode API unavailable");
    return JSON.parse(result.stdout);
  }

  list(scope) {
    return this.cache.get(keyOf(scope));
  }

  async refreshHosts(scope, terminals) {
    const hosts = terminals.filter(terminal => terminal.state === "live" &&
      (scope.machine ? terminal.address.startsWith(`${scope.machine}/`) : !terminal.address.includes("/")) &&
      terminal.program?.key === "opencode" &&
      Date.now() - (this.hosts.get(terminal.address)?.checked ?? -Infinity) >= 30000);
    await Promise.all(hosts.map(async host => {
      this.hosts.set(host.address, { ...this.hosts.get(host.address), checked: Date.now() });
      try {
        const result = await this.io.hc(["get", host.address, "--json"]);
        if (result.code === 0) {
          const terminal = JSON.parse(result.stdout);
          // Keep metadata only; never retain the CLI's screen/history fields.
          this.hosts.set(host.address, { checked: Date.now(), records: terminal.records, argv: terminal.argv,
            foreground: terminal.foreground, labels: terminal.labels });
        }
      } catch {}
    }));
  }

  async refresh(scope, now = Date.now()) {
    const key = keyOf(scope), previous = this.cache.get(key);
    if (previous?.loading || now - (previous?.checked ?? -Infinity) < OPENCODE_REFRESH_MS) return false;
    const entry = { ...previous, checked: now, loading: true };
    this.cache.set(key, entry);
    try {
      const sessions = new Map();
      let cursor, pages = 0;
      do {
        const page = await this.api(scope, "/api/session", cursor ? [`cursor=${cursor}`] :
          [`directory=${scope.directory}`, "archived=false", "limit=200", "order=desc"]);
        if (!Array.isArray(page.data)) throw Error("Invalid session list");
        for (const session of page.data) {
          if (validID(session.id) && session.location?.directory === scope.directory && !session.time?.archived)
            sessions.set(session.id, session);
        }
        cursor = page.cursor?.next;
      } while (cursor && ++pages < 10);
      const [active, permissions, forms, jobs] = await Promise.all([
        this.api(scope, "/api/session/active").catch(() => ({ data: {} })),
        this.api(scope, "/api/permission/request", [`location[directory]=${scope.directory}`]).catch(() => ({ data: [] })),
        this.api(scope, "/api/form", [`location[directory]=${scope.directory}`]).catch(() => ({ data: [] })),
        this.api(scope, "/api/experimental/job", ["kind=shell", "status=running"]).catch(() => ({ data: [] })),
      ]);
      const shellsBySession = new Map();
      for (const job of Array.isArray(jobs.data) ? jobs.data : []) {
        if (job.kind !== "shell" || job.status !== "running" || !/^sh_[a-zA-Z0-9]+$/.test(job.shellID)) continue;
        if (!shellsBySession.has(job.sessionID)) shellsBySession.set(job.sessionID, []);
        const title = String(job.title ?? "").replace(/\s+/g, " ").trim().slice(0, 240);
        shellsBySession.get(job.sessionID).push({
          id: job.shellID, kind: "shell", title: title || "Shell command",
        });
      }
      const blocked = new Set([...(permissions.data ?? []), ...(forms.data ?? [])].map(item => item.sessionID));
      const running = id => ["running", "busy", "retry"].includes(active.data?.[id]?.type);
      entry.sessions = [...sessions.values()].filter(session => !session.parentID).map(session => {
        const descendants = [...sessions.values()].filter(child => {
          const seen = new Set();
          while (child?.parentID && !seen.has(child.id)) {
            if (child.parentID === session.id) return true;
            seen.add(child.id);
            child = sessions.get(child.parentID);
          }
          return false;
        });
        const children = [
          ...descendants.filter(child => running(child.id) || blocked.has(child.id)).map(child => ({
            id: child.id, kind: "subagent", title: String(child.title || "Subagent").slice(0, 240),
            status: blocked.has(child.id) ? "blocked" : "working",
          })),
          ...[session, ...descendants].flatMap(child => shellsBySession.get(child.id) ?? []),
        ];
        return { ...session, title: String(session.title || "OpenCode").slice(0, 240),
          status: blocked.has(session.id) || descendants.some(child => blocked.has(child.id)) ? "blocked" :
            running(session.id) ? "working" : session.outcome === "succeeded" &&
              (session.time?.idle ?? 0) > (session.time?.viewed ?? 0) ? "done" : "idle",
          since: (running(session.id) ? session.time?.busy : session.time?.idle) ?? session.time?.updated ?? null,
          children };
      }).sort((a, b) => (a.time?.created ?? 0) - (b.time?.created ?? 0) || a.id.localeCompare(b.id));
      entry.partial = Boolean(cursor);
      entry.error = false;
    } catch {
      // Fall back to native rows, never launch from an unavailable/stale list.
      entry.error = true;
    } finally {
      entry.loading = false;
    }
    return true;
  }

  host(scope, session, terminals) {
    const sessions = this.list(scope)?.sessions ?? [session];
    return terminals.find(terminal => terminal.state === "live" &&
      terminal.labels?.["herdr.space"] === (scope.machine ? scope.space.replace(`${scope.machine}/`, "") : scope.space) &&
      (scope.machine ? terminal.address.startsWith(`${scope.machine}/`) : !terminal.address.includes("/")) &&
      hostSession({ ...this.hosts.get(terminal.address), ...terminal,
        records: terminal.records ?? this.hosts.get(terminal.address)?.records,
        argv: terminal.argv ?? this.hosts.get(terminal.address)?.argv }, sessions) === session.id &&
      String(terminal.program?.key ?? terminal.foreground?.name ?? "").toLowerCase() === "opencode");
  }

  async shellOutput(scope, id) {
    if (!/^sh_[a-zA-Z0-9]+$/.test(id)) throw Error("Invalid shell ID");
    const response = await this.api(scope, `/api/shell/${id}/output`, [`location[directory]=${scope.directory}`]);
    return response.data;
  }

  openChild(scope, host, parentID, childID) {
    const key = JSON.stringify([host.address, childID]);
    if (this.opening.has(key)) return this.opening.get(key);
    const task = this.openChildView(scope, host, parentID, childID, key).finally(() => this.opening.delete(key));
    this.opening.set(key, task);
    return task;
  }

  async openChildView(scope, host, parentID, childID, key) {
    if (!validID(parentID) || !validID(childID)) throw Error("Invalid subagent session ID");
    const recent = this.launched.get(key);
    if (recent) {
      const result = await this.io.hc(["get", recent, "--json"]);
      if (result.code === 0 && JSON.parse(result.stdout).state === "live") {
        this.io.run("terminal.peek", { terminal: recent });
        return;
      }
      this.launched.delete(key);
    }
    const seen = new Set();
    let id = childID;
    while (validID(id) && id !== parentID && !seen.has(id)) {
      seen.add(id);
      const { data: session } = await this.api(scope, `/api/session/${id}`);
      if (session?.id !== id || session.time?.archived || session.location?.directory !== scope.directory) break;
      id = session.parentID;
    }
    if (id !== parentID) throw Error("Subagent is no longer in this conversation");
    const result = await this.io.hc(["run", "--json", "--bg",
      ...(scope.machine ? ["--on", scope.machine] : []), "--cwd", scope.directory,
      "--parent", host.address, "--no-notify", "--label", `${CHILD_VIEW_LABEL}=${childID}`,
      "--", "opencode", "--session", childID]);
    if (result.code !== 0) throw Error("Could not open subagent");
    const terminal = JSON.parse(result.stdout);
    const address = terminal.address ?? terminal.terminal?.address;
    if (typeof address !== "string") throw Error("Core did not return a terminal address");
    this.launched.set(key, address);
    this.io.run("terminal.peek", { terminal: address });
  }

  open(scope, session, terminals) {
    const key = JSON.stringify([scope.space, scope.machine, session.id]);
    if (this.opening.has(key)) return this.opening.get(key);
    const task = this.openKnown(scope, session, terminals, key).finally(() => this.opening.delete(key));
    this.opening.set(key, task);
    return task;
  }

  focusPending(panes) {
    const request = this.pendingFocus;
    if (!request || !panes.some(pane => pane.terminal === request.address)) return;
    this.pendingFocus = null;
    this.io.run("space.select", { id: request.space });
    this.io.run("pane.focus", { terminal: request.address });
  }

  async openKnown(scope, session, terminals, key) {
    if (!validID(session.id)) throw Error("Invalid conversation ID");
    // Recheck the server immediately: --session would create an unknown ID.
    const response = await this.api(scope, `/api/session/${session.id}`);
    const known = response.data ?? response;
    if (known.id !== session.id || known.parentID || known.time?.archived || known.location?.directory !== scope.directory)
      throw Error("Conversation no longer available in this directory");
    const host = this.host(scope, session, terminals);
    if (host) {
      this.io.run("pane.focus", { terminal: host.address });
      return host.address;
    }
    const recent = this.launched.get(key);
    if (recent) {
      const check = await this.io.hc(["get", recent, "--json"]);
      const terminal = check.code === 0 ? JSON.parse(check.stdout) : null;
      if (terminal?.state === "live" && hostSession(terminal, [known]) === known.id &&
        (terminal.foreground?.name === "opencode" || terminal.argv?.[0] === "opencode")) {
        this.pendingFocus = { space: scope.space, address: recent };
        return recent;
      }
      this.launched.delete(key);
    }
    const tab = `oc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const space = scope.machine ? scope.space.replace(`${scope.machine}/`, "") : scope.space;
    const result = await this.io.hc(["run", "--json", "--bg", "--keep", "--no-parent", "--no-notify",
      ...(scope.machine ? ["--on", scope.machine] : []), "--cwd", scope.directory,
      "--label", `herdr.space=${space}`, "--label", `herdr.tab=${tab}`,
      "--label", `${SESSION_LABEL}=${known.id}`, "--", "opencode", "--session", known.id]);
    if (result.code !== 0) throw Error("Could not launch OpenCode");
    const terminal = JSON.parse(result.stdout);
    const address = terminal.address ?? terminal.terminal?.address;
    if (typeof address !== "string") throw Error("Core did not return a terminal address");
    this.launched.set(key, address);
    this.pendingFocus = { space: scope.space, address };
    this.io.run("space.select", { id: scope.space });
    return address;
  }
}
