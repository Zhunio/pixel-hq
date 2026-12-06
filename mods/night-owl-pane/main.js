import { View, div, svg, image } from "gpui-kit";
import { h_flex, InputState, Input } from "gpui-base";
import { panes, props, run, theme, layout, shared, setShared, appHome, readTextFile, writeTextFile } from "herdr";
import { agentOf, duckMood, duckWidth, mood } from "./duck.js";
import { textSize } from "./typography.js";

const MONO = "JetBrains Mono";

const notch = (c, [l, r, t, b]) => [
  div().absolute().left(l + 2).right(r + 2).top(t).bottom(b).bg(c),
  div().absolute().left(l).right(r).top(t + 2).bottom(b + 2).bg(c),
];

const box = (frame, fill, shadow) => [
  ...notch(shadow, [2, 0, 2, 0]),
  ...notch(frame, [0, 2, 0, 2]),
  ...notch(fill, [2, 4, 2, 4]),
];

// Match the tab's stepped pixel ring, with each animated cell clipped in place.
const spinner = (c) => {
  const ring = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
  const fade = [1, 0.8, 0.55, 0.35, 0.2, 0.12, 0.12, 0.12];
  return div().relative().size(14).flex_none().overflow_hidden().children(ring.map(([x, y], index) =>
    div().absolute().left(x * 5).top(y * 5).size(4).overflow_hidden()
      .children([...new Set(fade)].map(opacity => div().absolute().left(0).top(0).size(4)
        .font_family("JetBrains Mono").text_size(8).line_height("4px").text_color(c).opacity(opacity)
        .frames(Array.from({ length: 8 }, (_, frame) =>
          fade[(frame - index + 8) % 8] === opacity ? "█" : ""), 110)))));
};
const bang = (c) => div().relative().flex_none().w(4).h(10)
  .children([div().absolute().left(1).top(0).w(2).h(6).bg(c), div().absolute().left(1).top(8).w(2).h(2).bg(c)]);
const tick = (c) => div().relative().flex_none().w(10).h(10)
  .children([[0, 6], [2, 8], [4, 6], [6, 4], [8, 2]].map(([x, y]) => div().absolute().left(x).top(y - 2).w(2).h(4).bg(c)));

const ROLE = (p) => agentOf(p.program?.key)?.role ?? (p.program?.shell ? "Terminal" : (p.program?.name ?? "Contractor"));

function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter(child => !child.hidden);
    children = [visible.find(child => child.id === node.active) ?? visible[0]];
  }
  for (const child of children) { const f = paneFrame(child); if (f) return f; }
  return null;
}

function locationContext(pane) {
  const name = pane.cwd?.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || pane.cwd || "~";
  const segment = (text, color, edge) => h_flex().h(textSize(18)).flex_none().items_center()
    .when(edge !== "first", el => el.child(svg("mods/night-owl-pane/powerline-notch.svg").w(textSize(6)).h(textSize(18)).flex_none().text_color(color)))
    .child(h_flex().h(textSize(18)).px(6).items_center().bg(color)
      .when(edge === "last", el => el.rounded_r(textSize(9)))
      .child(text))
    .when(edge !== "last", el => el.child(svg("mods/night-owl-pane/powerline-tip.svg").w(textSize(6)).h(textSize(18)).flex_none().text_color(color)));
  return h_flex().id(`pane-context-${pane.pane}`).flex_none().gap(1).items_center()
    .font_family("VictorMono Nerd Font").font_bold().text_size(textSize(11)).text_color("#ffffff")
    .child(segment(`\uf07b ${name}`, "#d99112", "first").tooltip(pane.cwd ?? ""))
    .when(Boolean(pane.branch), el => el.child(segment(`\uf09b \ue0a0 ${pane.branch}`, "#ff5424", "last")
      .id(`pane-branch-${pane.pane}`).tooltip(`Git branch · ${pane.branch}`)));
}

export default class NightOwlPane extends View {
  init(_props, cx) {
    this.hovered = false;
    this.editing = null;
    this.file = `${appHome()}/night-owl-pane-names.json`;
    cx.spawn(async (cx) => {
      if (shared("night-owl-pane.names")) return;
      const raw = await readTextFile(this.file).catch(() => null);
      try { const v = JSON.parse(raw ?? "{}"); if (v && typeof v === "object" && !shared("night-owl-pane.names")) { setShared("night-owl-pane.names", v); cx.notify(); } } catch {}
    });
    this.input = InputState.new({ placeholder: "" });
    this.input.on("submit", (_e, cx) => this.commit(cx));
    this.input.on("blur", (_e, cx) => { if (this.editing) { this.editing = null; cx.notify(); } });
  }

  start(field, pane, current, cx) {
    this.editing = { field, pane };
    this.input.set_value(current);
    cx.notify();
    cx.timer.after(40, () => this.input.focus());
  }

  commit(cx) {
    const e = this.editing;
    if (!e) return;
    const v = this.input.value().trim().slice(0, 40);
    const names = { ...(shared("night-owl-pane.names") ?? {}) };
    const mine = { ...(names[e.pane] ?? {}) };
    if (v) mine[e.field] = v; else delete mine[e.field];
    if (Object.keys(mine).length) names[e.pane] = mine; else delete names[e.pane];
    setShared("night-owl-pane.names", names);
    const text = JSON.stringify(names, null, 2);
    cx.spawn(async () => { const raw = await readTextFile(this.file).catch(() => null); await writeTextFile(this.file, text, raw).catch(() => {}); });
    this.editing = null;
    cx.notify();
  }

  me() { return panes().find((p) => p.pane === props()?.pane); }

  button(t, id, icon, command, args) {
    return div().id(id).relative().p(4).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); run(command, args); })
      .child(svg(`mods/night-owl-pane/${icon}.svg`).size(14).text_color(t.dim));
  }

  render(cx) {
    const t = theme();
    const p = this.me();
    if (!p) return div();
    const st = p.status;
    const pane = p.pane;
    const species = agentOf(p.program?.key)?.species ?? null;
    const bottom = paneFrame(layout())?.header?.position === "bottom";
    const H = 30;
    const avatar = species
      ? div().flex_none().w(duckWidth(H)).h(H).child(duckMood(mood(st ?? "idle"), H, { species }))
      : div().flex_none().size(24).relative().flex().items_center().justify_center()
          .children(box(t.raised, t.chrome, t.surface))
          .font_family(MONO).font_bold().text_size(textSize(11)).text_color(t.muted).child(">_");
    const custom = (shared("night-owl-pane.names") ?? {})[pane] ?? {};
    const title = custom.name ?? ((((p.program?.agent || p.program?.shell) && p.program.name) || p.title || p.program?.name) || "shell");
    const chip = (text, color, iconEl, raw) => h_flex().flex_none().gap(5).px(7).h(textSize(20)).items_center().relative()
      .children(notch(color + "22", [0, 0, 0, 0]))
      .child(div().absolute().left(1).right(1).top(0).h(1).bg(color + "66"))
      .child(div().absolute().left(1).right(1).bottom(0).h(1).bg(color + "66"))
      .child(div().absolute().left(0).top(1).bottom(1).w(1).bg(color + "66"))
      .child(div().absolute().right(0).top(1).bottom(1).w(1).bg(color + "66"))
      .font_family(MONO).font_bold().text_size(textSize(9.5)).text_color(color)
      .when(Boolean(iconEl), el => el.child(iconEl))
      .child(raw ? text : text.toUpperCase());
    // hc terminal address (same as $HC_TERMINAL_ID in that pane), shown left of the status chip
    // Double-click copies the address to the clipboard; the chip says "copied" for a moment.
    const termId = p.terminal
      ? chip(this.copied === pane ? "copied" : p.terminal, this.copied === pane ? (t.done ?? "#8ec07c") : (t.dim ?? "#9a8f86"), null, true)
          .id(`pt-${pane}`).h(textSize(18)).text_size(textSize(11)).cursor_pointer().tooltip(`hc terminal ${p.terminal} (double-click to copy)`)
          .on_click((e, cx) => {
            if (e.click_count < 2) return;
            cx.stop_propagation();
            cx.write_to_clipboard(p.terminal);
            this.copied = pane;
            cx.notify();
            cx.timer.after(1200, (cx) => { if (this.copied === pane) { this.copied = null; cx.notify(); } });
          })
      : null;
    const status = st === "working" ? chip("typing", "#addb67", spinner("#addb67"))
      : st === "blocked" ? chip("needs you", t.blocked, bang(t.blocked))
      : st === "done" ? chip("shipped", "#addb67", tick("#addb67"))
      : species ? chip("on break", t.dim ?? "#9a8f86") : null;
    const edit = (field, el, width) => this.editing?.pane === pane && this.editing.field === field
      ? div().id(`pe-${pane}-${field}`).flex_none().w(textSize(width)).h(textSize(22)).px(6).flex().items_center().relative()
          .children(notch(t.chrome, [0, 0, 0, 0]))
          .child(div().absolute().left(0).right(0).top(0).bottom(0).border_1().border_color(t.accent))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).child(Input.new(this.input).h_full().font_family(MONO).text_size(textSize(11.5)).text_color(t.foreground))
      : el.cursor_text().hover((s) => s.bg(t.hover)).tooltip("Click to rename")
          .on_click((_e, cx) => { cx.stop_propagation(); this.start(field, pane, field === "role" ? (custom.role ?? ROLE(p)) : title, cx); });
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(10)
      .gap(9)
      .items_center()
      .bg(t.background)
      .when(bottom, el => el.border_t(1))
      .when(!bottom, el => el.border_b(1))
      .border_color(t.border)
      .text_size(textSize(12))
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .child(avatar)
      .child(h_flex().flex_none().gap(7).items_center()
        .child(edit("name", div().id(`pn-${pane}`).truncate().max_w(220).px(3).font_family(MONO).font_bold().text_size(textSize(12)).text_color(t.foreground).child(title), 170))
        .child(edit("role", div().id(`pr-${pane}`).flex_none().px(6).h(textSize(18)).flex().items_center().relative()
          .children(notch("#89b4fa22", [0, 0, 0, 0]))
          .child(div().absolute().left(1).right(1).top(0).h(1).bg("#89b4fa66"))
          .child(div().absolute().left(1).right(1).bottom(0).h(1).bg("#89b4fa66"))
          .child(div().absolute().left(0).top(1).bottom(1).w(1).bg("#89b4fa66"))
          .child(div().absolute().right(0).top(1).bottom(1).w(1).bg("#89b4fa66"))
          .font_family(MONO).font_bold().text_size(textSize(11)).text_color("#b4befe")
          .child((custom.role ?? ROLE(p)).toUpperCase()), 120)))
      .when(Boolean(termId), el => el.child(termId))
       .child(h_flex().id(`pane-location-${pane}`).flex_1().min_w(0).overflow_x_scroll().items_center()
         .child(locationContext(p)))
      .when(Boolean(status), el => el.child(status))
      .when(this.hovered, el => el
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
}
