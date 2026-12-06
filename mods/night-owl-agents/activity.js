// Preserve Pixel HQ's reporting contract for every supported agent integration:
// agent.threads / agent.jobs labels, plus real child terminals from herdr-core.
export function activityAll(all) {
  return new Map(all.map(terminal => {
    const labels = terminal.labels ?? {};
    const count = value => {
      const number = Number.parseInt(value, 10);
      return Number.isFinite(number) && number > 0 ? number : 0;
    };
    const children = all.filter(child => child.parent === terminal.address && child.state === "live");
    const interns = [
      ...Array.from({ length: Math.min(count(labels["agent.threads"]), 50) }, () => ({
        status: "working",
      })),
      ...children.map(child => ({
        status: String(child.status?.state ?? child.status ?? "idle"),
      })),
    ];
    const jobs = Math.min(count(labels["agent.jobs"]), 99);
    const aged = String(labels["agent.jobs_started"] ?? "").split(",")
      .filter(value => Number(value) > 0 && Date.now() - Number(value) > 60000).length;
    return [terminal.address, {
      interns, jobs, long: Math.min(jobs, Math.max(count(labels["agent.jobs_long"]), aged)),
    }];
  }));
}
