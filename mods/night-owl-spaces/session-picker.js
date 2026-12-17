// The Spaces mod owns titles and order. This overlay only filters its published
// open-session projection and validates real targets against Herdr's live model.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { shared, spaces, panes, agents, run, theme, settings, props, closeOverlay } from "herdr";

export default class SessionPicker {
  init(_props, cx) {
    this.sidebar = _props.sidebar;
    this.numberCloud = _props.numberCloud;
    this.shortcutLeft = _props.shortcutLeft;
    this.filter = "";
    this.selected = null;
    this.scroll = 0;
    this.handle = cx.focus_handle();
    this.input = InputState.new({ placeholder: "Search open session titles, spaces or machines…" });
    this.input.on("change", (_e, cx) => {
      this.filter = this.input.value();
      this.selected = this.rows()[0]?.key ?? null;
      this.scroll = 0;
      cx.notify();
    });
    this.input.on("submit", () => this.go(this.selection(this.rows())));
    this.input.focus();
    cx.timer.after(50, () => this.input.focus());
  }

  rows() {
    const published = shared("pixel-hq.sessions.v1");
    if (!Array.isArray(published)) return [];
    const liveSpaces = spaces();
    const livePanes = panes();
    const words = this.filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return published.flatMap(session => {
      const space = liveSpaces.find(space => space.id === session.space && (space.machine ?? null) === session.machine);
      const tab = space?.tabs?.find(tab => tab.id === session.tab);
      if (!tab || typeof session.title !== "string") return [];
      const pane = session.kind === "terminal"
        ? livePanes.find(pane => pane.tab === tab.id && pane.pane === session.pane && pane.terminal === session.terminal)
        : null;
      if (session.kind !== "tab" && !pane) return [];
      const identity = `${session.machine ?? "This computer"} · ${space.name} · ${session.program}`;
      if (!words.every(word => `${session.title} ${identity}`.toLowerCase().includes(word))) return [];
      return [{ ...session, identity, key: `${session.space}:${session.tab}:${session.pane ?? ""}`,
        focused: space.active && tab.active && (pane ? pane.focused : true) }];
    });
  }

  selection(rows) {
    return rows.find(row => row.key === this.selected) ?? rows.find(row => row.focused) ?? rows[0];
  }

  close() {
    closeOverlay(props().overlay);
  }

  go(target) {
    // Re-resolve at activation: a tab can close while the picker is open.
    const live = target && this.rows().find(row => row.key === target.key);
    if (!live) return;
    this.close();
    run("space.select", { id: live.space });
    run("tab.select", { id: live.tab });
    if (live.kind === "terminal") run("pane.focus", { pane: live.pane });
  }

  entries(rows) {
    const entries = [];
    let machine, space, top = 0;
    const add = entry => {
      entries.push({ ...entry, top });
      top += entry.height;
    };
    for (const session of rows) {
      if (machine !== session.machine) {
        machine = session.machine;
        add({ kind: "machine", machine, height: 30 });
        space = undefined;
      }
      if (space !== session.space) {
        space = session.space;
        add({ kind: "space", space, height: 36 });
      }
      const children = session.display?.folded ? 0 :
        (session.display?.members?.length ?? 0) + (session.display?.conversation?.children?.length ?? 0);
      add({ kind: "session", session, height: 30 + children * 26 });
    }
    return entries;
  }

  sessionRow(session, t) {
    const space = spaces().find(space => space.id === session.space);
    const rendered = session.kind === "terminal"
      ? this.sidebar.agentList.renderSessionTarget(t, session)
      : [this.sidebar.tabRows(space, t).get(session.tab)?.row].filter(Boolean);
    const [row, ...helpers] = rendered;
    if (!row) return div();
    row.id(`pixel-session-${session.key}`).relative().h(30).tooltip(`${session.title}\n${session.identity}`)
      .when(session.key === this.selected, el => el.bg(t.hover))
      .on_click(() => this.go(session));
    if (session.shortcut !== null && session.shortcut !== undefined) {
      row.child(this.numberCloud(session.shortcut).absolute().left(this.shortcutLeft).top(-4));
    }
    return v_flex().children([row, ...helpers]);
  }

  heading(entry, rows, t) {
    if (entry.kind === "machine") {
      return h_flex().h(30).px(8).gap(7).items_center()
        .text_size(11).text_color(t.dim)
        .child(svg(`mods/night-owl-spaces/${entry.machine ? "server" : "monitor"}.svg`).size(13))
        .child(div().font_family("JetBrains Mono").font_bold().text_size(10)
          .child(`${entry.machine ?? "This computer"}`.toUpperCase() + " LINE"));
    }
    const space = spaces().find(space => space.id === entry.space);
    const color = (shared("space.colors") ?? {})[space.id] ?? "#8fa3f0";
    const fill = color.startsWith("#") ? color : t[color] ?? "#8fa3f0";
    const count = rows.filter(row => row.space === space.id).length;
    return h_flex().h(36).px(8).gap(8).items_center()
      .cursor_pointer().hover(el => el.bg(t.hover))
      .on_click(() => {
        this.close();
        run("space.select", { id: space.id });
      })
      .child(div().flex_1().min_w(0).child(this.sidebar.card(space, 0, rows.find(row => row.space === space.id)?.spaceGit, fill, t)))
      .child(div().flex_none().text_size(11).text_color(t.dim).child(String(count)));
  }

  render() {
    const t = theme();
    const rows = this.rows();
    const selected = this.selection(rows);
    this.selected = selected?.key ?? null;
    const index = rows.indexOf(selected);
    this.sidebar.crew = new Map();
    for (const agent of agents()) {
      if (!this.sidebar.crew.has(agent.space)) this.sidebar.crew.set(agent.space, []);
      this.sidebar.crew.get(agent.space).push(agent);
    }
    const entries = this.entries(rows);
    const selectedEntry = entries.find(entry => entry.session?.key === selected?.key);
    const height = Math.min(560, this.listHeight ?? 560);
    const total = entries.reduce((total, entry) => total + entry.height, 0);
    const maxScroll = Math.max(0, total - height);
    this.scroll = Math.max(0, Math.min(this.scroll, maxScroll));
    if (selectedEntry) {
      // Keep the selected parent row visible; its helper tree may be taller
      // than the viewport and must not push the parent offscreen.
      this.scroll = Math.max(selectedEntry.top + 30 - height, Math.min(this.scroll, selectedEntry.top));
    }

    return v_flex().id("pixel-session-picker").track_focus(this.handle).w_full().min_h(0)
      .p(18).gap(10).bg(t.popover).text_size(13)
      .on_key_down((event, cx) => {
        if (event.key === "escape") {
          cx.stop_propagation();
          this.close();
          return;
        }
        if (event.key !== "down" && event.key !== "up") return;
        if (rows.length) this.selected = rows[(index + (event.key === "down" ? 1 : rows.length - 1)) % rows.length].key;
        cx.stop_propagation();
        cx.notify();
      })
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(16).font_semibold().text_color(t.foreground).child("Open sessions"))
        .child(div().text_size(12).text_color(t.muted).child(`${rows.length} · ↑ ↓ select · Enter focus · Esc close`)))
      .child(h_flex().h(38).flex_none().px(10).items_center().rounded(8).border_1().border_color(t.accent).bg(t.background)
        .child(Input.new(this.input).flex_1().h_full().text_size(14).text_color(t.foreground)))
      .when(!rows.length, el => el.child(div().py(20).text_color(t.muted)
        .child(this.filter ? "No matching open sessions" : "No open sessions available from the Zhunio HQ sidebar")))
      .child(v_flex().id("pixel-session-results").relative().h(Math.min(560, total)).min_h(0).overflow_hidden()
        .on_size_change((size, cx) => {
          const next = size.height / (Number(settings().zoom) || 1);
          if (Math.abs(next - (this.listHeight ?? 560)) > 0.5 && next > 0) {
            this.listHeight = next;
            cx.notify();
          }
        })
        .on_scroll_wheel((event, cx) => {
          this.scroll = Math.max(0, Math.min(this.scroll - event.delta.y, maxScroll));
          // Keep selection inside the viewport without snapping small trackpad
          // deltas back to the selected row's top on the next render.
          const pickable = entries.filter(entry => entry.kind === "session");
          let at = Math.max(0, index);
          while (at < rows.length - 1 && pickable[at].top < this.scroll) at++;
          while (at > 0 && pickable[at].top + 30 > this.scroll + height) at--;
          this.selected = rows[at]?.key ?? null;
          cx.notify();
        })
        .children(entries.flatMap(entry => {
          const top = entry.top - this.scroll;
          if (top + entry.height <= 0 || top >= height) return [];
          return [div().absolute().left(0).right(0).top(top).h(entry.height)
            .child(entry.kind === "session" ? this.sessionRow(entry.session, t) : this.heading(entry, rows, t))];
        })));
  }
}
