// OpenCode child sessions are not terminals. Publish only their running count;
// Herdr's own integration remains responsible for the parent session and status.
export function attachHelpers(api, reportCount) {
  const sessions = new Map();
  const statuses = new Map();
  const deleted = new Set();
  let delivered;
  let chain = Promise.resolve();
  let closed = false;

  function root(id) {
    const visited = new Set();
    while (id && !visited.has(id) && !deleted.has(id)) {
      visited.add(id);
      const session = sessions.get(id) ?? api.data.session.get(id);
      if (!session) return;
      if (!session.parentID) return id;
      id = session.parentID;
    }
  }

  function count() {
    const route = api.ui.router.current();
    const selected = route.type === "session" ? root(route.sessionID) : undefined;
    if (!selected) return 0;
    const family = new Set([...api.data.session.family(selected), ...sessions.keys(), ...statuses.keys()]);
    return [...family].filter(id => id !== selected && root(id) === selected &&
      (statuses.get(id) ?? api.data.session.status(id)) === "running").length;
  }

  function sync() {
    if (closed) return chain;
    chain = chain.then(async () => {
      if (closed) return;
      const value = count();
      if (value === delivered) return;
      await reportCount(value);
      delivered = value;
    }).catch(() => {});
    return chain;
  }

  const unsubscribe = api.data.listen(({ details: event }) => {
    const data = event.data;
    if (!data?.sessionID || !event.type.startsWith("session.")) return;
    const id = data.sessionID;
    switch (event.type) {
      case "session.created":
        sessions.set(id, { id, parentID: data.parentID });
        deleted.delete(id);
        break;
      case "session.deleted":
        deleted.add(id);
        sessions.delete(id);
        statuses.delete(id);
        break;
      case "session.execution.started":
        statuses.set(id, "running");
        break;
      case "session.execution.succeeded":
      case "session.execution.failed":
      case "session.execution.interrupted":
      case "session.idle":
        statuses.set(id, "idle");
        break;
      default:
        return;
    }
    void sync();
  });
  void sync();

  return {
    sync,
    async close() {
      closed = true;
      unsubscribe();
      await chain;
      await reportCount(0).catch(() => {});
    },
  };
}
