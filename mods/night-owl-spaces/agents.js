import { div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, terminals, panes, focused, spaces, hc, exec, checking, run, shared, setAgentOrder, window, layoutOptions, notify, openOverlay } from "herdr";
import { DUCK_CENTER, duckMood, duckWidth, mood, speciesOf } from "./avatars.js";
import { CHILD_VIEW_LABEL, OPENCODE_REFRESH_MS, NativeOpenCodeSessions, conversationScopes } from "./opencode-sessions.js";
import { textSize } from "./typography.js";

const rank = { blocked: 4, done: 3, working: 2, idle: 1 };
const urgency = status => rank[status] ?? 0;
const sections = { blocked: "Needs you", done: "Done", working: "Working", idle: "Idle" };
const statusColors = { working: "#ecc48d", done: "#addb67" };
const helperAvatarHeight = 20;
const helperIconWidth = duckWidth(helperAvatarHeight);
const shellIconSize = 16;
const helperRowHeight = 26;
export const groupedBySpace = () => shared("agents.sort") === "grouped";

// Same miniature office artwork as the Spaces list (mods cannot import siblings).
function spaceRoom(space, crew, t) {
  const marks = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
  const color = (shared("space.colors") ?? {})[space] ?? "ansi6";
  const fill = color.startsWith("#") ? color : marks[color] ?? t[color];
  const soften = c => {
    if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
    const [a, b] = [c, "#d6deeb"].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * 0.3).toString(16).padStart(2, "0")).join("");
  };
  const frame = soften(fill);
  const R = (x, y, w, h, c) => div().absolute().left(x * 0.3).top(y * 0.3).w(w * 0.3).h(h * 0.3).bg(c);
  const lit = crew.some(a => a.status === "working"), any = crew.length > 0;
  const skin = a => {
    const k = String(a.program?.key ?? a.program?.name ?? a.app ?? "").toLowerCase();
    return k.includes("hermes") ? ["#E8B04A", "#2F3346"] : k.includes("claude") ? ["#D97757", "#D97757"] : k.includes("codex") ? ["#5B6CF0", "#5B6CF0"] : k.includes("opencode") ? ["#4A5B80", "#F7F4EC"] : (k.includes("antigravity") || k === "agy") ? ["#F6A03A", "#3186FF"] : ["#F1E7D3", "#F1E7D3"];
  };
  const room = div().relative().w(16.2).h(12).flex_none().overflow_hidden()
    .child(R(0, 0, 54, 24, any ? "#2a2f52" : "#20243d")).child(R(0, 0, 54, 3, frame)).child(R(0, 3, 54, 1, "#ffffff22"))
    .child(R(4, 7, 22, 15, "#0c0e1c")).child(R(5, 8, 20, 13, lit ? "#1a2350" : "#0e1226"))
    .child(R(6, 15, 4, 6, "#121733")).child(R(11, 12, 5, 9, "#121733")).child(R(17, 16, 6, 5, "#121733"))
    .child(R(12, 14, 1, 1, "#f5e9b0")).child(R(14, 17, 1, 1, "#f5e9b0")).child(R(7, 17, 1, 1, "#e0b94a")).child(R(19, 18, 1, 1, "#e0b94a"))
    .child(R(20, 10, 3, 3, lit ? "#f7efc0" : "#9a947a")).child(R(14, 8, 1, 13, "#0c0e1c"))
    .child(R(31, 6, 19, 16, "#0a0c1a")).child(R(32, 7, 17, 14, "#10132a"))
    .children([["#f4723a", 0, 9], ["#8fcb4f", 3, 10], ["#37c5d6", 0, 6], ["#f9d23c", 2, 11], ["#c678dd", 0, 8], ["#ef5350", 4, 9]].map(([c, x, w], k) => {
      const bar = R(34 + x, 9 + k * 2, Math.min(w, 13 - x), 1, c);
      return lit && k % 2 === 0 ? bar.loop("opacity", { from: 0.4, to: 1, period: 800 + k * 200, easing: "ease-in-out" }) : bar;
    }))
    .child(R(0, 24, 54, 16, "#242843")).child(R(0, 24, 54, 2, "#171a2c")).child(R(0, 31, 54, 1, "#1c1f36")).child(R(18, 26, 1, 14, "#1c1f36")).child(R(36, 26, 1, 14, "#1c1f36"))
    .children([0, 1, 2].flatMap(k => {
      const x = 3 + k * 17, a = crew[k];
      const pet = a ? (() => { const [c1, c2] = skin(a); return [R(x + 2, 24, 10, 8, "#3c4054"), R(x + 3, 23, 8, 4, c1), R(x + 3, 26, 8, 4, c2), R(x + 4, 25, 1, 2, "#14131f"), R(x + 8, 25, 1, 2, "#14131f")]; })() : [];
      const glow = R(x + 3, 30, 8, 3, a ? a.status === "blocked" ? t.blocked : "#d8def0" : "#323650");
      const mark = a?.status === "blocked" ? [R(x + 12, 20, 2, 5, t.blocked).loop("opacity", { from: 0.2, to: 1, period: 700, easing: "linear" }), R(x + 12, 26, 2, 2, t.blocked)] : a?.status === "done" ? [R(x + 11, 21, 2, 2, "#addb67"), R(x + 2, 20, 2, 2, "#ffeb95")] : [];
      return [...pet, R(x, 32, 14, 3, "#646a8c"), R(x, 32, 14, 1, "#8a91b6"), glow, ...mark];
    }));
  return div().id(`agent-space-room-${space}`).relative().w(18.6).h(14.4).flex_none()
    .children([div().absolute().left(1.2).top(0).w(16.2).h(14.4).bg(frame), div().absolute().left(0).top(1.2).w(18.6).h(12).bg(frame)])
    .child(div().absolute().left(1.2).top(1.2).child(room));
}

// Keep the same title rules as the shipped Agents list.
const clean = s => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();

function labelsFor(list) {
  const leads = new Map();
  for (const pane of panes()) {
    if (!pane.terminal) continue;
    const lead = leads.get(pane.tab);
    if (!lead || (!lead.program?.agent && (pane.program?.agent || (!lead.focused && pane.focused)))) leads.set(pane.tab, pane);
  }
  const tabs = new Map(spaces().flatMap(s => s.tabs).map(tab => [tab.id, tab]));
  const counts = new Map();
  for (const a of list) counts.set(a.tab, (counts.get(a.tab) ?? 0) + 1);
  const labels = new Map();
  const seen = new Map();
  for (const a of list) {
    const tab = tabs.get(a.tab);
    const many = counts.get(a.tab) > 1;
    const lead = many ? a : leads.get(a.tab);
    const program = lead?.program?.name;
    const live = clean(lead?.title);
    const path = /^[~/]|^[A-Za-z]:\\/.test((lead?.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
    const telling = live && live !== (lead?.terminal ?? lead?.address) && live !== program && !path && !live.includes("@") && live.toLowerCase() !== lead?.program?.key;
    const rawLabel = tab ? ((tab.name === program || !tab.named || many) && telling ? live : tab.name) : a.title || a.program?.name || "";
    const label = a.program?.key === "opencode" ? rawLabel?.replace(/^OC\s*\|\s*/, "") : rawLabel;
    const detail = /^\d+$/.test(label) ? null : label;
    const key = JSON.stringify([a.space_name, detail]);
    seen.set(key, (seen.get(key) ?? 0) + 1);
    labels.set(a.address, { label, detail, key });
  }
  for (const entry of labels.values()) {
    if (entry.detail === null && seen.get(entry.key) > 1) entry.detail = entry.label;
  }
  return labels;
}

function sessionTitle(agent, { label, detail }) {
  return detail ?? (/^\d+$/.test(label) ? agent.program?.name || label : label);
}

function age(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "<1m";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

function appIcon(program, size, t) {
  if (!program?.icon) return null;
  return program.tint
    ? svg(program.icon).size(size).flex_none().text_color(t.foreground)
    : image(program.icon).size(size).flex_none();
}

function mark(t, status, compact = false) {
  if (status === "blocked") return h_flex().h(18).px(compact ? 4 : 6).flex_none().items_center().justify_center().rounded(5)
    .bg(t.blocked + "26").text_color(t.blocked).text_size(textSize(10.5)).font_semibold().child(compact ? "!" : "Needs you");
  const slot = h_flex().w(14).flex_none().items_center().justify_center();
  if (status === "working") return slot.child(svg("mods/workspace-chrome/spinner.svg").size(12).text_color(t.working).spin(900));
  const dot = div().size(7).rounded_full();
  if (status === "idle") return slot.child(dot.border(1.5).border_color(t.idle ?? t.dim));
  return status === "done" ? slot.child(dot.bg(t.done)) : slot;
}

function subagentBadge(t, count, species) {
  return h_flex().gap(2).flex_none().items_center()
    .tooltip(`${count} running subagent${count === 1 ? "" : "s"}`)
    .child(div().flex_none().child(duckMood("stab", 14, { species })))
    .child(div().text_size(textSize(10)).text_color(t.muted).child(`×${count}`));
}

function shellBadge(t, count) {
  return h_flex().gap(2).flex_none().items_center()
    .tooltip(`${count} running shell command${count === 1 ? "" : "s"}`)
    .child(svg("mods/workspace-chrome/terminal.svg").size(14).flex_none().text_color(t.muted))
    .child(div().text_size(textSize(10)).text_color(t.muted).child(`×${count}`));
}

// Agent address -> helpers folded (true) or shown (false), as the person last chose. Read fresh
// each time: several copies of this mod share the store, and none may write over another's click.
function helperChoices() {
  try {
    const value = JSON.parse(localStorage.getItem("helpers.folded") ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
const saveHelperChoices = choices => localStorage.setItem("helpers.folded", JSON.stringify(choices));

export class AgentList {
  constructor(cx, persist) {
    this.openCode = new NativeOpenCodeSessions({ exec, hc, run });
    this.persist = persist;
    this.idleOpen = localStorage.getItem("idle.open") === "true";
    this.folded = new Set();
    this.pendingPins = new Map();
    this.writingPins = new Set();
    this.restoringPins = new Set();
    try { this.changed = JSON.parse(localStorage.getItem("agents.changed") ?? "{}"); }
    catch { this.changed = {}; }
    if (!this.changed || typeof this.changed !== "object" || Array.isArray(this.changed)) this.changed = {};

    if (persist) cx.timer.every(OPENCODE_REFRESH_MS, cx => { if (window()?.visible && agents().length) cx.notify(); });
  }

  restorePins(all) {
    const stored = localStorage.getItem("agents.pendingPins");
    if (!stored) return;
    let pins;
    try { pins = JSON.parse(stored); } catch { return; }
    if (!Array.isArray(pins) || !pins.length) return;

    const live = new Map(all.filter(terminal => terminal.state === "live").map(terminal => [terminal.address, terminal]));
    // The core's label is the confirmation, even if the write was sent earlier.
    const pending = pins.filter(address => {
      if (typeof address !== "string" || !address) return false;
      const terminal = live.get(address);
      if (!terminal || terminal.labels?.["herdr.pinned"]) {
        this.restoringPins.delete(address);
        return !terminal;
      }
      if (!this.restoringPins.has(address)) {
        this.restoringPins.add(address);
        run("terminal.pin", { terminal: address, pinned: true });
      }
      return true;
    });
    if (pending.length !== pins.length) localStorage.setItem("agents.pendingPins", JSON.stringify(pending));
  }

  togglePin(agent, cx) {
    const request = this.pendingPins.get(agent.address);
    this.writePin(agent.address, !(request?.visible ? request.pinned : agent.pinned), cx);
  }

  writePin(address, pinned, cx) {
    const request = { pinned, accepted: false, visible: true };
    this.pendingPins.set(address, request);
    this.hovered = null;
    cx.notify();
    // The feedback can expire while an older request still holds up this one.
    cx.timer.after(4000, cx => {
      if (this.pendingPins.get(address) !== request) return;
      request.visible = false;
      if (request.accepted) this.pendingPins.delete(address);
      cx.notify();
    });

    // Use the same core label as terminal.pin, with a result we can check.
    // Serialize clicks on one row so a slow pin cannot overwrite a newer unpin.
    if (this.writingPins.has(address)) return;
    this.writingPins.add(address);
    cx.spawn(async cx => {
      try {
        for (let next = this.pendingPins.get(address); next; next = this.pendingPins.get(address)) {
          let accepted = false;
          try {
            const result = await hc(["label", address, `herdr.pinned=${next.pinned ? "1" : ""}`]);
            accepted = result.code === 0;
          } catch {}
          if (this.pendingPins.get(address) !== next) continue;
          if (accepted && next.visible) next.accepted = true;
          else this.pendingPins.delete(address);
          cx.notify();
          break;
        }
      } finally {
        this.writingPins.delete(address);
      }
    });
  }

  track(list, now) {
    let dirty = false;
    for (const a of list) {
      const status = a.status === "done" ? "idle" : a.status;
      const previous = this.changed[a.address];
      if ((previous?.s ?? previous?.status) === status) continue;
      this.changed[a.address] = { s: status, at: now };
      dirty = true;
    }
    if (!dirty) return;
    const addresses = new Set(list.map(a => a.address));
    for (const [address, entry] of Object.entries(this.changed)) {
      if (!addresses.has(address) && now - entry.at > 30 * 86400000) {
        delete this.changed[address];
      }
    }
    // A fold outlives its agent only as long as the agent's age record does.
    if (this.persist) {
      const choices = helperChoices();
      const stale = Object.keys(choices).filter(a => !addresses.has(a) && !(a in this.changed));
      if (stale.length) { for (const a of stale) delete choices[a]; saveHelperChoices(choices); }
    }
    if (this.persist) localStorage.setItem("agents.changed", JSON.stringify(this.changed));
  }

  row(t, a, { label, detail }, members, now, byPriority, folded, forced) {
    const toggle = (_e, cx) => {
      cx.stop_propagation();
      saveHelperChoices({ ...helperChoices(), [a.address]: !folded });
      cx.notify();
    };
    const duration = age(now - this.changed[a.address].at);
    const machine = a.address.includes("/") ? a.address.split("/")[0] : null;
    const elapsed = Math.max(0, now - (a.since ?? this.changed[a.address].at));
    const species = speciesOf(a.program?.key ?? a.app, a.space);
    const pic = duckMood(mood(a.status, elapsed), 22, { species });
    const title = sessionTitle(a, { label, detail });
    const terminal = terminals().find(terminal => terminal.address === a.address);
    const threads = Math.max(0, Math.min(50, Number.parseInt(terminal?.labels?.["agent.threads"], 10) || 0));
    const shellJobs = Math.max(0, Math.min(99, Number.parseInt(terminal?.labels?.["agent.jobs"], 10) || 0));
    const helperStatus = members.reduce((top, kid) => urgency(kid.status) > urgency(top) ? kid.status : top, null);
    return h_flex().id(`agent-${a.address}`).px(8).py(2).gap(7).rounded(8).flex_none().items_center()
      .when(!byPriority, el => el.ml(12))
      .when(a.focused, el => el.bg("#10293e"))
      .hover(s => s.bg(t.hover)).cursor_pointer()
      .tooltip([a.space_name, detail, a.status, machine].filter(Boolean).join(" · "))
      .on_hover((over, cx) => {
        if (over) this.hovered = a.address;
        else if (this.hovered === a.address) this.hovered = null;
        cx.notify();
      })
      .on_click(() => run("pane.focus", { pane: a.pane }))
      .when(Boolean(pic), el => el.child(div().id(`agent-icon-${a.address}`).flex_none().child(pic)
        .when(members.length > 0 && !forced, icon => icon.on_click(toggle))))
      .child(div().flex_1().min_w(0).ml(4).truncate().font_semibold().text_size(12).text_color(t.foreground).child(title))
      .when(threads > 0, el => el.child(subagentBadge(t, threads, species)))
      .when(shellJobs > 0, el => el.child(shellBadge(t, shellJobs)))
      .when(Boolean(machine), el => el.child(div().text_size(textSize(10)).text_color(t.dim).child(machine)))
      .when(members.length > 0, el => el.child(h_flex().id(`helper-fold-${a.address}`).gap(2).flex_none().items_center()
        .text_size(textSize(11.5)).text_color(folded ? t[helperStatus] ?? t.dim : t.dim)
        .when(!forced, btn => btn.h(18).px(3).rounded(4).cursor_pointer()
          .hover(s => s.bg(t.hover).text_color(t.foreground))
          .on_click(toggle).tooltip(folded ? "Show helpers" : "Hide helpers"))
        .child(svg(`mods/workspace-chrome/chevron-${folded ? "right" : "down"}.svg`).size(11))
        .when(folded, btn => btn.child(String(members.length)))))
      .when(this.hovered === a.address, el => el.child(
        div().id(`pin-${a.address}`).p(2).rounded(4).flex_none().text_color(t.dim).cursor_pointer()
          .hover(s => s.bg(t.hover).text_color(t.foreground))
          .tooltip(a.pinned ? "Unpin" : "Pin to the top")
          .on_click((_e, cx) => {
            cx.stop_propagation();
            this.togglePin(a, cx);
          })
          .child(svg(`mods/workspace-chrome/${a.pinned ? "pin-off" : "pin"}.svg`).size(13))))
      .when(this.hovered !== a.address, el => el
        .when(Boolean(a.worktree), row => row.child(div().id(`worktree-${a.address}`).w(16).h(16).mr(-5).flex_none()
          .flex().items_center().justify_center()
          .text_size(textSize(11)).tooltip(`Linked worktree · ${a.worktree}`).child("🌿")))
        .child(div().w(24).flex_none().flex().justify_end().text_size(textSize(10.5)).text_color(t.dim).child(duration)));
  }

  subRow(t, parent, { terminal: k, status, lines }, shown, listed, byPriority) {
    const pic = duckMood(mood(status, 0), helperAvatarHeight, { species: speciesOf(k.program?.key ?? k.app) });
    return this.helperRow(t, {
      id: `helper-${parent}-${k.address}`, lines, pic, byPriority, selected: k.address === shown,
      title: k.name || k.template || k.program?.name || k.address,
      onClick: () => run(listed.has(k.address) ? "pane.focus" : "terminal.peek", { terminal: k.address }),
    });
  }

  helperRow(t, { id, lines, pic, byPriority, selected, title, onClick }) {
    return h_flex().id(id).h(helperRowHeight).pl(28).pr(8).rounded(7).flex_none().items_center()
      .when(!byPriority, el => el.ml(12))
      .when(selected, el => el.bg(t.selected)).hover(s => s.bg(t.hover)).cursor_pointer()
      .on_click(onClick)
      .children(lines.map(line => div().relative().w(9).h(helperRowHeight).mr(4).flex_none()
        .when(line === "│" || line === "├", el => el.child(div().absolute().left(0).top(-4).bottom(0).w(2)
          .border_l(1.5).border_color(t.input)))
        .when(line === "├", el => el.child(div().absolute().left(0).top(helperRowHeight / 2 - 1.5).w(9).h(1.5)
          .border_b(1.5).border_color(t.input)))
        .when(line === "└", el => el.child(div().absolute().left(0).top(-4).w(9).h(helperRowHeight / 2 + 4)
          .border_l(1.5).border_b(1.5).border_color(t.input).rounded_bl(6)))))
      .child(div().relative().w(helperIconWidth).h(helperAvatarHeight).mr(8).flex_none()
        .when(Boolean(pic), icon => icon.child(pic)))
      .child(div().flex_1().min_w(0).truncate().text_color(selected ? t.foreground : t.muted).child(title));
  }

  conversationChildren(t, scope, host, session, kids, shown, listed, byPriority) {
    const children = session.children ?? [];
    return [
      ...children.map((child, index) => this.helperRow(t, {
        id: `opencode-child-${host.address}-${child.id}`,
        lines: [index === children.length - 1 && !kids.length ? "└" : "├"], byPriority, title: child.title,
        pic: child.kind === "shell" ? svg("mods/workspace-chrome/terminal.svg").absolute().size(shellIconSize)
          .left(Math.round(helperIconWidth * DUCK_CENTER - shellIconSize / 2))
          .top((helperAvatarHeight - shellIconSize) / 2).text_color(t.muted)
          : duckMood(mood(child.status, 0), helperAvatarHeight, { species: speciesOf("opencode", scope.space) }),
        onClick: (_e, cx) => {
          if (child.kind === "shell") {
            openOverlay({ mod: "night-owl-spaces", kind: "popup", width: 680, height: 420, props: { shellOutput: { scope, child } } });
            return;
          }
          cx.spawn(async () => {
            try {
              await this.openCode.openChild(scope, host, session.id, child.id);
            } catch {
              notify({ title: "OpenCode subagent", body: "Could not open the child conversation.", level: "error" });
            }
          });
        },
      })),
      ...kids.map(kid => this.subRow(t, host.address, kid, shown, listed, byPriority)),
    ];
  }

  spaceSummary(space) {
    return this.summaries?.get(space);
  }

  sessionTargets(space) {
    return this.navigation?.get(space) ?? new Map();
  }

  // The picker lives in this mod too, so it can reuse the actual sidebar rows
  // without discovering conversations again or copying avatar/status artwork.
  renderSessionTarget(t, target) {
    const agent = agents().find(agent => agent.address === target.terminal && agent.pane === target.pane);
    if (!agent || !target.display) return [];
    const { members, folded, forced, conversation, conversationScope, changedAt, worktree } = target.display;
    const displayedAgent = { ...agent, worktree };
    const all = terminals();
    const kids = members.flatMap(member => {
      const terminal = all.find(terminal => terminal.address === member.address && terminal.state === "live");
      return terminal ? [{ terminal, status: member.status, lines: member.lines }] : [];
    });
    this.changed[agent.address] = { status: agent.status, at: changedAt };
    const now = Date.now();
    const scope = conversationScope ?? { space: target.space };
    const row = conversation
      ? this.conversationRow(t, scope, displayedAgent, conversation, now, kids, folded, forced)
      : this.row(t, displayedAgent, { label: target.title, detail: target.title }, kids, now, false, folded, forced);
    const listed = new Map(agents().map(agent => [agent.address, agent.status]));
    if (folded) return [row];
    const shown = focused()?.agent;
    const children = conversation ? this.conversationChildren(t, scope, displayedAgent, conversation, kids, shown, listed, false)
      : kids.map(kid => this.subRow(t, agent.address, kid, shown, listed, false));
    return [row, ...children];
  }

  async openSessionTarget(target) {
    if (target.kind === "conversation") await this.openCode.open(target.scope, target.session, terminals());
    else run("pane.focus", { pane: target.pane });
  }

  refreshConversations(cx) {
    if (checking() || !window()?.visible) return;
    this.openCode.focusPending(panes());
    for (const scope of conversationScopes(spaces(), panes())) {
      const entry = this.openCode.list(scope);
      if (entry?.loading || Date.now() - (entry?.checked ?? -Infinity) < OPENCODE_REFRESH_MS) continue;
      cx.spawn(async cx => {
        if (await this.openCode.refresh(scope)) {
          await this.openCode.refreshHosts(scope, terminals());
          cx.notify();
        }
      });
    }
  }

  conversationRow(t, scope, host, session, now, members = [], folded = false, forced = false) {
    const elapsed = session.since === null ? 0 : Math.max(0, now - session.since);
    const status = host?.status ?? session.status;
    const childCount = members.length + (session.children?.length ?? 0);
    const toggle = (_e, cx) => {
      cx.stop_propagation();
      saveHelperChoices({ ...helperChoices(), [host.address]: !folded });
      cx.notify();
    };
    return h_flex().id(`opencode-session-${scope.space}-${session.id}`).ml(12).px(8).py(2).gap(7)
      .rounded(8).flex_none().items_center()
      .when(host?.focused, el => el.bg("#10293e"))
      .hover(el => el.bg(t.hover)).cursor_pointer()
      .tooltip(`OpenCode conversation · ${session.title} · ${status}${this.openCode.list(scope)?.partial ? " · history truncated at 2,000 sessions" : ""}`)
      .on_click((_e, cx) => {
        if (host) { run("pane.focus", { terminal: host.address }); return; }
        cx.spawn(async () => {
          try {
            await this.openCode.open(scope, session, terminals());
          } catch {
            notify({ title: "OpenCode session", body: "Could not open conversation. Check OpenCode/core availability and refresh the list.", level: "error" });
          }
        });
      })
      .child(div().flex_none().child(duckMood(mood(status, elapsed), 22, { species: speciesOf("opencode", scope.space) }))
        .when(childCount > 0 && !forced, icon => icon.on_click(toggle)))
      .child(div().flex_1().min_w(0).ml(4).truncate().font_semibold().text_size(12).text_color(t.foreground).child(session.title))
      .when(childCount > 0, el => el.child(h_flex().id(`helper-fold-${host.address}`).gap(2).flex_none().items_center()
        .when(!forced, btn => btn.h(18).px(3).rounded(4).cursor_pointer().on_click(toggle)
          .tooltip(folded ? "Show helpers" : "Hide helpers"))
        .child(svg(`mods/workspace-chrome/chevron-${folded ? "right" : "down"}.svg`).size(11))
        .when(folded, btn => btn.child(String(childCount)))))
      .when(Boolean(host?.worktree), el => el.child(div().id(`worktree-${host.address}`).w(16).h(16).mr(-5).flex_none()
        .flex().items_center().justify_center()
        .text_size(textSize(11)).tooltip(`Linked worktree · ${host.worktree}`).child("🌿")))
      .child(div().w(24).flex_none().flex().justify_end().text_size(textSize(10.5)).text_color(t.dim).child(session.since === null ? "" : age(elapsed)));
  }

  rows(t, rail, spaceOrder = null, git = {}) {
    const all = terminals();
    const paneList = panes(), spaceList = spaces();
    if (this.persist) this.restorePins(all);
    const list = agents().map(agent => {
      const space = spaceList.find(space => space.id === agent.space);
      const directory = paneList.find(pane => pane.pane === agent.pane || pane.terminal === agent.address)?.cwd;
      const checkout = git[JSON.stringify([space?.machine ?? null, directory])];
      agent = { ...agent, worktree: checkout?.linked ? checkout.top : null };
      const request = this.pendingPins.get(agent.address);
      if (!request?.visible) return agent;
      if (request.accepted && agent.pinned === request.pinned) {
        this.pendingPins.delete(agent.address);
        return agent;
      }
      return { ...agent, pinned: request.pinned };
    });
    const listed = new Map(list.map(a => [a.address, a.status]));
    const families = new Map();
    for (const k of all) {
      if (!k.parent || k.state !== "live" || k.labels?.[CHILD_VIEW_LABEL]) continue;
      if (!families.has(k.parent)) families.set(k.parent, []);
      families.get(k.parent).push(k);
    }
    const tree = (parent, lead = []) => {
      const members = families.get(parent) ?? [];
      return members.flatMap((k, i) => {
        const last = i === members.length - 1;
        const reportedStatus = listed.get(k.address) ?? (k.status === "error" ? "blocked" : k.status === "done" ? "idle" : k.status);
        // A live command is working; a shell with only startup flags may be at its prompt.
        const runningCommand = reportedStatus == null && !k.program?.agent && k.argv?.length > 0
          && (!k.program?.shell || k.argv.slice(1).some(arg => !arg.startsWith("-")));
        const status = runningCommand ? "working" : reportedStatus;
        return [{ terminal: k, status, lines: [...lead, last ? "└" : "├"] }, ...tree(k.address, [...lead, last ? "" : "│"])];
      });
    };
    const helpers = new Map(list.map(a => [a.address, tree(a.address)]));
    const nested = new Set([...helpers.values()].flatMap(ks => ks.map(k => k.terminal.address)));
    const status = a => [a.status, ...helpers.get(a.address).map(k => k.status === "done" ? "idle" : k.status)]
      .reduce((top, next) => urgency(next) > urgency(top) ? next : top, null);
    const now = Date.now();
    this.track(list, now);
    const top = list.filter(a => rail || a.pinned || !nested.has(a.address)).map(a => ({ agent: a, state: status(a) }));
    const conversations = new Map(), scopes = new Map();
    if (spaceOrder !== null) for (const scope of conversationScopes(spaceList, paneList)) {
      const entry = this.openCode.list(scope);
      if (!entry?.sessions || entry.error) continue;
      for (const session of entry.sessions) {
        const terminal = this.openCode.host(scope, session, all);
        let host = terminal && list.find(agent => agent.address === terminal.address);
        // A unique title is sufficient to place a row under its visible tab,
        // but clicking still requires native session-ID validation for reuse.
        if (!host && entry.sessions.filter(item => item.title === session.title).length === 1) {
          const matches = list.filter(agent => agent.space === scope.space && agent.program?.key === "opencode" &&
            (!paneList.some(pane => pane.terminal === agent.address && pane.cwd) ||
              paneList.some(pane => pane.terminal === agent.address && pane.cwd === scope.directory)) &&
            !conversations.has(agent.address) &&
            (agent.title === session.title || agent.title === `OC | ${session.title}`));
          if (matches.length === 1) host = matches[0];
        }
        if (host) {
          scopes.set(host.address, scope);
          conversations.set(host.address, [session]);
          for (const other of list) {
            if (other.address !== host.address && this.openCode.host(scope, session, all.filter(terminal => terminal.address === other.address)))
              conversations.set(other.address, []);
          }
        }
      }
    }
    this.summaries = new Map();
    for (const { agent, state } of top) {
      const summary = this.summaries.get(agent.space) ?? { count: 0, blocked: 0 };
      const projected = conversations.get(agent.address);
      summary.count += projected ? projected.length : 1;
      summary.blocked += projected
        ? Math.max(projected.filter(session => session.status === "blocked").length, Number(state === "blocked"))
        : Number(state === "blocked");
      this.summaries.set(agent.space, summary);
    }
    const byPriority = spaceOrder === null && !groupedBySpace();
    if (byPriority) top.sort((a, b) => urgency(b.state) - urgency(a.state)
      || this.changed[b.agent.address].at - this.changed[a.agent.address].at
      || b.agent.seq - a.agent.seq);
    const pinned = top.filter(item => item.agent.pinned);
    const rest = top.filter(item => !item.agent.pinned);

    const ordered = spaceOrder === null ? [...pinned, ...rest]
      : spaceOrder.flatMap(space => {
        const members = [...pinned, ...rest].filter(item => item.agent.space === space);
        const tabs = spaces().find(s => s.id === space)?.tabs ?? [];
        const known = new Set(tabs.map(tab => tab.id));
        return [...tabs.flatMap(tab => members.filter(item => item.agent.tab === tab.id)),
          ...members.filter(item => !known.has(item.agent.tab))];
      });
    setAgentOrder(ordered.map(({ agent }) => agent.address));
    // A fixed cell centered in the rail: the rail is wider where window buttons sit above it.
    if (rail) return ordered.map(({ agent: a }, i) => h_flex().flex_none().justify_center().child(h_flex().id(`agent-${a.address}`).w(36).h(26).px(1).gap(3)
      .rounded(6).flex_none().items_center().when(a.focused, el => el.bg(t.selected)).hover(s => s.bg(t.hover))
      .tooltip(`${a.space_name} · ${a.tab_name}`).on_click(() => run("pane.focus", { pane: a.pane }))
      .child(h_flex().flex_1().min_w(0).justify_end().child(appIcon(a.program, 15, t) ?? div().text_color(a.focused ? t.foreground : t.muted).child(String(i + 1))))
      .child(mark(t, a.status, true))));

    const titles = labelsFor(ordered.map(({ agent }) => agent));
    const shown = focused()?.agent;
    const choices = helperChoices();
    const presentation = new Map();
    const memberRows = ({ agent: a }) => {
      const kids = helpers.get(a.address);
      const projected = conversations.get(a.address);
      const conversation = projected?.[0];
      const scope = scopes.get(a.address);
      const forced = kids.some(k => k.status === "blocked") || conversation?.children?.some(child => child.status === "blocked");
      const folded = (choices[a.address] ?? layoutOptions().helpers === "folded") && !forced;
      presentation.set(a.address, {
        changedAt: this.changed[a.address].at, folded, forced, worktree: a.worktree,
        members: kids.map(kid => ({ address: kid.terminal.address, status: kid.status, lines: kid.lines })),
        conversation: conversation ? {
          id: conversation.id, title: conversation.title, status: conversation.status,
          since: conversation.since, children: conversation.children,
        } : null,
        conversationScope: scope,
      });
      if (projected) {
        if (!projected.length && kids.length) return [this.row(t, a, titles.get(a.address), kids, now, byPriority, folded, forced),
          ...(folded ? [] : kids.map(k => this.subRow(t, a.address, k, shown, listed, byPriority)))];
        const rows = projected.flatMap(session => [
          this.conversationRow(t, scope, a, session, now, kids, folded, forced),
          ...(!folded ? this.conversationChildren(t, scope, a, session, kids, shown, listed, byPriority) : []),
        ]);
        return rows;
      }
      return [this.row(t, a, titles.get(a.address), kids, now, byPriority, folded, forced),
        ...(folded ? [] : kids.map(k => this.subRow(t, a.address, k, shown, listed, byPriority)))];
    };
    this.navigation = new Map();
    if (spaceOrder !== null) return new Map(spaceOrder.map(space => {
      const tabs = new Map(), targets = new Map();
      for (const item of ordered.filter(item => item.agent.space === space)) {
        if (!tabs.has(item.agent.tab)) tabs.set(item.agent.tab, []);
        if (!targets.has(item.agent.tab)) targets.set(item.agent.tab, []);
        const rows = memberRows(item);
        tabs.get(item.agent.tab).push(...rows);
        if (rows.length) targets.get(item.agent.tab).push({
          kind: "terminal", pane: item.agent.pane, focused: item.agent.focused, row: rows[0],
          terminal: item.agent.address,
          title: conversations.get(item.agent.address)?.[0]?.title ?? sessionTitle(item.agent, titles.get(item.agent.address)),
          program: item.agent.program?.name ?? "Agent", status: item.agent.status,
          display: presentation.get(item.agent.address),
        });
      }
      this.navigation.set(space, targets);
      return [space, tabs];
    }));
    const groups = pinned.length ? [{ id: "pinned", label: "Pinned", members: pinned }] : [];
    for (const item of rest) {
      const { agent, state } = item;
      const section = state ?? "idle";
      const id = byPriority ? `status-${section}` : `space-${agent.space}`;
      if (groups.at(-1)?.id === id) groups.at(-1).members.push(item);
      else groups.push({ id, label: byPriority ? sections[section] : agent.space_name, members: [item], state: byPriority ? section : null });
    }
    return groups.flatMap(({ id, label, members, state }) => {
      const spaceGroup = !byPriority && id !== "pinned";
      const space = spaceGroup ? spaces().find(s => s.id === members[0].agent.space) : null;
      const folder = space?.folder;
      const spaceTitle = folder ? folder.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || "/" : space?.name ?? label;
      const idle = state === "idle";
      const open = idle ? this.idleOpen : !this.folded.has(id);
      const top = members.reduce((top, { agent }) => urgency(agent.status) > urgency(top) ? agent.status : top, null);
      const header = h_flex().id(`agent-section-${id}`).mt(4).h(26).px(8).gap(7).flex_none().items_center().text_size(textSize(11.5))
        .text_color(spaceGroup ? t.foreground : idle ? t.muted : state === "blocked" ? t.blocked : statusColors[state] ?? t.dim)
        .when(spaceGroup, el => el.child(spaceRoom(members[0].agent.space, list.filter(a => a.space === members[0].agent.space), t)))
        .child(div().min_w(0).font_medium()
           .when(spaceGroup, el => el.font_bold())
           .when(state === "blocked" || state === "done" || state === "working" || state === "idle", el => el.font_bold().text_size(textSize(12.5)))
          .truncate().tooltip(spaceGroup ? `${spaceTitle}${folder ? ` · ${folder}` : ""}` : label).child(spaceGroup ? spaceTitle : label))
        .when(byPriority || spaceGroup || !open, el => el.child(div().text_color(t.dim).child(String(members.length))))
        .rounded(7).hover(s => s.bg(t.hover)).cursor_pointer()
        .on_click((_e, cx) => {
          if (idle) {
            this.idleOpen = !open;
            if (this.persist) localStorage.setItem("idle.open", String(this.idleOpen));
          } else if (open) this.folded.add(id);
          else this.folded.delete(id);
          cx.notify();
        })
        .child(div().flex_1())
        .when(!open && !byPriority && top && top !== "idle", el => el.child(mark(t, top, true)))
        .when(!open || idle, el => el.child(svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`).size(13).text_color(t.dim)));
      return [header, ...(open ? members.flatMap(memberRows) : [])];
    });
  }
}
