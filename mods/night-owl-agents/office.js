import { div } from "gpui-kit";
import { agents, terminals, spaces, run, shared, theme } from "herdr";
import { scene, sceneLayout } from "./scene.js";
import { activityAll } from "./activity.js";
import { OfficeState } from "./office-state.js";
import { textSize } from "./typography.js";
import { Weather } from "./weather.js";

export class Office {
  constructor() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem("office") || "null"); } catch {}
    this.state = new OfficeState(saved?.today ?? shared("pixel-hq.today"), saved?.events ?? []);
    this.weather = new Weather();
  }

  render(width, height, cx) {
    const now = Date.now(), list = agents(), all = terminals();
    const today = this.state.update(list, now);
    const saved = JSON.stringify({ today, events: this.state.events });
    if (saved !== this.saved) {
      try { localStorage.setItem("office", saved); } catch {}
      this.saved = saved;
    }
    const activity = activityAll(all);
    const blocked = list.filter(agent => agent.status === "blocked");
    const options = {
      now: new Date(now), music: false, weatherPill: true,
      spaces: spaces().map(space => ({ id: space.id, name: space.name, status: space.status, active: space.active })),
      needYou: blocked.length,
      load: list.reduce((total, agent) => {
        const work = activity.get(agent.address);
        return total + (work ? work.interns.length + work.jobs : 0);
      }, 0),
      shipped: today.shipped,
      droop: blocked.some(agent => now - (agent.since ?? this.state.changed.get(agent.address)?.at ?? now) >= 300000),
      board: {
        events: this.state.events, workMs: today.workMs,
        blocked: blocked.map(agent => String(agent.space_name || agent.program?.name || "").toUpperCase()),
        blockedSince: blocked.length === 1
          ? blocked[0].since ?? this.state.changed.get(blocked[0].address)?.at ?? now
          : null,
        fuel: all.filter(terminal => terminal.state === "live").flatMap(terminal => {
          const labels = terminal.labels ?? {};
          const raw = labels["agent.quota"] ?? labels["claude.quota"] ?? labels["codex.quota"];
          if (raw === undefined || raw === "" || !Number.isFinite(Number(raw))) return [];
          return [{ q: Math.max(0, Math.min(100, Number(raw))),
            who: String(terminal.program?.name || terminal.app || "AGENT").toUpperCase() }];
        }).sort((a, b) => a.q - b.q),
        hot: list.flatMap(agent => {
          const raw = all.find(terminal => terminal.address === agent.address)?.labels?.["agent.context"];
          const pct = Number(raw);
          return raw !== undefined && pct >= 80 ? [{ who: String(agent.space_name || agent.program?.name || "").toUpperCase(), p: pct }] : [];
        }).sort((a, b) => b.p - a.p),
      },
    };
    const geometry = sceneLayout(width, height);
    const drawing = scene(width, height, options);
    for (const [index, building] of geometry.buildings.entries()) {
      const space = options.spaces[index];
      if (!space) continue;
      drawing.child(div().id(`office-building-${space.id}`).absolute().left(building.x).top(building.y - 4).w(building.w).h(building.h + 4)
        .cursor_pointer().tooltip(`${space.name} · ${space.status || "quiet"}`)
        .on_click(() => run("space.select", { id: space.id })));
    }
    if (geometry.board) drawing.child(wallBoard(geometry.board, options));
    drawing.child(this.weather.render(geometry, cx, options.now));
    return drawing;
  }
}

// Pixel HQ's native animated ticker, without its dashboard/music launchers.
function wallBoard(B, o) {
  const d = o.board, now = Date.now();
  const ago = time => {
    const minutes = Math.max(0, Math.round((now - time) / 60000));
    return minutes < 1 ? "JUST NOW" : minutes < 60 ? `${minutes} MIN AGO` : `${Math.floor(minutes / 60)} HR AGO`;
  };
  const hm = ms => {
    const minutes = Math.round(ms / 60000);
    return minutes < 60 ? `${minutes}MIN`
      : `${Math.floor(minutes / 60)}H${minutes % 60 ? ` ${minutes % 60}MIN` : ""}`;
  };
  const fuel = d.fuel[0], gaugeWidth = fuel ? 24 : 0;
  const textLeft = B.x + gaugeWidth + 18, textWidth = B.w - gaugeWidth - 38;
  const fit = Math.max(1, Math.floor((textWidth - 2) / (textSize(10) * 0.61)));
  const needs = o.needYou > 0;
  const blockedAge = d.blockedSince != null && now - d.blockedSince >= 60000
    ? ` (${ago(d.blockedSince)})` : "";
  const panels = needs
    ? [o.needYou > 1
      ? `! ${o.needYou} AGENTS NEED YOU`
      : `! ${d.blocked[0] || "AGENT"} NEEDS YOU${blockedAge}`]
    : [
      ...d.events.filter(event => event.kind === "shipped" && now - event.at < 6 * 3600000).slice(0, 3)
        .map(event => `${event.who} FINISHED (${ago(event.at)})`),
      `${o.shipped} SESSION${o.shipped === 1 ? "" : "S"} FINISHED (TODAY)`,
      ...(d.workMs >= 60000 ? [`🤖 WORKED (${hm(d.workMs)} TODAY)`] : []),
      ...d.hot.slice(0, 2).map(agent => `${agent.who} 💬 CONTEXT (${agent.p}% FULL)`),
      ...(o.load ? [`🤖 ×${o.load} WORKING`] : []),
    ];
  const frames = [];
  for (const panel of panels) {
    const text = panel.replace(/\s+/g, " ").trim();
    const characters = Array.from(text);
    if (characters.length <= fit) { frames.push(...Array(12).fill(text)); continue; }
    frames.push(...Array(6).fill(characters.slice(0, fit).join("")));
    for (let offset = 1; offset <= characters.length - fit; offset++) frames.push(characters.slice(offset, offset + fit).join(""));
    frames.push(...Array(6).fill(characters.slice(-fit).join("")));
  }
  const text = div().id("office-ticker-text").absolute().left(textLeft).top(B.y + 2).w(textWidth).h(B.h - 4)
    .overflow_hidden().flex().items_center().font_family("JetBrains Mono").font_bold()
    .text_size(textSize(10)).text_color(needs ? theme().blocked : "#ffeb95").frames(frames.slice(0, 600), 250);
  const indicator = needs ? theme().blocked : "#4bea42";
  const board = div().id("office-ticker").absolute().left(0).top(0).w(B.x + B.w + 4).h(B.y + B.h + 4)
    .tooltip(panels.join("\n"))
    .child(div().absolute().left(B.x - 2).top(B.y - 2).w(B.w + 4).h(B.h + 4).bg("#020b1c").rounded(3))
    .child(div().absolute().left(B.x - 1).top(B.y - 1).w(B.w + 2).h(B.h + 2).bg("#172952").rounded(3).border_1()
      .border_color(needs ? theme().blocked : "#4c64ac"))
    .child(div().absolute().left(B.x + 1).top(B.y + 1).w(B.w - 2).h(B.h - 2).bg("#041329").rounded(2))
    .child(div().absolute().left(B.x + 3).top(B.y - 1).w(B.w - 6).h(1).bg("#8570c9"))
    .child(div().absolute().left(B.x + 3).top(B.y + B.h).w(B.w - 6).h(1).bg("#365ca8"))
    .child(div().absolute().left(B.x + 5).top(B.y + B.h / 2 - 4).size(9).rounded(3).bg(indicator + "1c"))
    .child(div().absolute().left(B.x + 7).top(B.y + B.h / 2 - 2).size(5).rounded(2).bg(indicator))
    .when(needs, el => el.child(div().absolute().left(B.x - 2).top(B.y - 2).w(B.w + 4).h(B.h + 4)
      .border_1().border_color(theme().blocked).loop("opacity", { from: 0.2, to: 1, period: 900, easing: "ease-in-out" })))
    .child(text)
    .children([0, 1, 2].flatMap(stripe => Array.from({ length: 6 }, (_, step) =>
      div().absolute().left(B.x + B.w - 20 + stripe * 4 + step).top(B.y + B.h / 2 + 3 - step).w(2).h(1).bg("#426fae"))));
  if (fuel) {
    const color = fuel.q <= 10 ? "#ef5350" : fuel.q <= 25 ? "#ffeb95" : "#addb67";
    for (let index = 0; index < 5; index++) {
      const lit = index < Math.ceil(fuel.q / 20);
      const segment = div().absolute().left(B.x + 17 + index * 4).top(B.y + 4).w(3).h(B.h - 8).bg(lit ? color : "#2a2e48");
      if (lit && fuel.q <= 10) segment.loop("opacity", { from: 0.3, to: 1, period: 700, easing: "ease-in-out" });
      board.child(segment);
    }
    board.child(div().absolute().left(B.x + gaugeWidth + 13).top(B.y + 3).w(1).h(B.h - 6).bg(theme().raised));
  }
  return board;
}
