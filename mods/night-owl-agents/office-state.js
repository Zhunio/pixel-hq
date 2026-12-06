const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const freshDay = date => ({ day: dayKey(date), shipped: 0, workMs: 0, bySpace: {} });

// Data needed by the drawing, not a second source of agent status or ordering.
export class OfficeState {
  constructor(saved, events = []) {
    this.today = saved ? JSON.parse(JSON.stringify(saved)) : null;
    this.events = events;
    this.changed = new Map();
  }

  update(agents, now) {
    const date = new Date(now);
    if (this.today?.day !== dayKey(date)) this.today = freshDay(date);
    const midnight = new Date(date); midnight.setHours(0, 0, 0, 0);
    for (const agent of agents) {
      const status = agent.status === "done" ? "idle" : agent.status;
      const previous = this.changed.get(agent.address);
      if (previous?.status === status) continue;
      if (previous?.status === "working") {
        const elapsed = Math.max(0, Math.min(6 * 3600000, now - Math.max(previous.at, midnight.getTime())));
        this.today.workMs += elapsed;
        const space = agent.space_name || "?";
        this.today.bySpace[space] = (this.today.bySpace[space] ?? 0) + elapsed;
        if (status === "idle") this.today.shipped += 1;
      }
      if (previous && (status === "blocked" || (previous.status === "working" && status === "idle"))) {
        this.events = [{
          who: String(agent.space_name || agent.program?.name || agent.address).toUpperCase(),
          kind: status === "blocked" ? "needs" : "shipped", at: now,
        }, ...this.events].slice(0, 6);
      }
      this.changed.set(agent.address, { status, at: now });
    }
    const live = new Set(agents.map(agent => agent.address));
    for (const address of this.changed.keys()) if (!live.has(address)) this.changed.delete(address);
    return this.today;
  }
}
