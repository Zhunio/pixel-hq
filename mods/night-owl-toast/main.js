// Pixel HQ's Night Owl notifications. Preserve the shipped toast's actions,
// login-copy flow and content sizing; Herdr still owns delivery and timeouts.
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, run, theme, shared, agents } from "herdr";
import { duckMood, mood, speciesOf } from "./avatars.js";

const LEVEL = { error: "#ff5370", warning: "#ffeb95", success: "#addb67", info: "#82aaff" };
const INSET = { error: "#3a2031", warning: "#362f24", success: "#1c3029", info: "#0e2946" };
const MUTED = "#b8bfd9";

function notificationSession(action) {
  const args = action?.args ?? {};
  const sessions = shared("pixel-hq.sessions.v1");
  if (!Array.isArray(sessions)) return null;
  let matches;
  if (action?.name === "agent.focus" && typeof args.terminal === "string") {
    matches = sessions.filter(session => session.terminal === args.terminal);
  } else if (action?.name === "pane.focus" && typeof args.terminal === "string") {
    matches = sessions.filter(session => session.terminal === args.terminal);
  } else if (action?.name === "pane.focus" && typeof args.pane === "string") {
    matches = sessions.filter(session => session.pane === args.pane);
  } else if (action?.name === "tab.select" && typeof args.id === "string") {
    matches = sessions.filter(session => session.tab === args.id);
  } else {
    return null;
  }
  if (matches.length !== 1 || typeof matches[0].title !== "string" || !matches[0].title.trim()) return null;
  const session = matches[0];
  const agent = agents().find(agent => agent.address === session.terminal
    && (action.name !== "tab.select" || agent.tab === args.id)
    && (action.name !== "pane.focus" || !args.pane || agent.pane === args.pane));
  if (!agent) return null;
  const names = [session.title, agent.tab_name, agent.title]
    .filter(value => typeof value === "string" && value.trim());
  const spaces = [session.spaceName, agent.space_name]
    .filter(value => typeof value === "string" && value.trim());
  return {
    title: [session.title, session.spaceName]
      .filter(value => typeof value === "string" && value.trim()).join(" · "),
    species: speciesOf(agent.program?.key ?? agent.app, session.space ?? agent.space),
    status: session.display?.conversation?.status ?? agent.status ?? "idle",
    identities: [...names, ...spaces.flatMap(space => names.flatMap(name => [
      `${space} / ${name}`, `${space} · ${name}`, `${name} · ${space}`,
    ]))],
  };
}

export default class Toast extends View {
  render() {
    const t = theme();
    const p = props() ?? {};
    const login = /^([a-z0-9][a-z0-9_.-]{0,31}) needs login; run hc machine login \1$/.exec(p.body ?? "");
    const command = login ? `hc machine login ${login[1]}` : null;
    const session = login ? null : notificationSession(p.action);
    // Herdr's native body can be only "space / tab"; its title carries the event.
    const identityOnly = session?.identities.includes(p.body?.trim());
    const body = session ? identityOnly && p.title ? p.title : p.body || p.title : p.body;
    const text = value => p.fitHeight
      ? div().child(value)
      : div().truncate().child(typeof value === "string" ? value.split("\n", 1)[0] : value);
    return div().id("night-owl-toast")
      .when(p.fitHeight, el => el.w_full().min_h(70).flex_none())
      .when(!p.fitHeight, el => el.size_full())
      .p(4).rounded(8).border_2().border_color(LEVEL[p.level] ?? LEVEL.info)
      .bg("#10162a").cursor_pointer().hover(s => s.bg("#18223b"))
      .tooltip([p.title, p.body].filter(Boolean).join("\n"))
      .on_click(() => {
        if (p.action?.name) run(p.action.name, p.action.args ?? {});
        closeOverlay(p.overlay);
      })
      .child(h_flex().id("toast-inset")
      .when(p.fitHeight, el => el.w_full().min_h(58).py(8))
      .when(!p.fitHeight, el => el.size_full())
      .px(10).gap(10).items_center().rounded(4).border_1().border_color(INSET[p.level] ?? INSET.info)
      .child(session ? div().id("toast-session-avatar").size(36).flex_none().flex().items_center().justify_center()
          .child(duckMood(mood(session.status), 24, { species: session.species, portrait: true }))
        : p.icon ? image(p.icon).w(18).h(18).flex_none()
        : div().id("toast-level").size(8).rounded(4).flex_none().bg(LEVEL[p.level] ?? LEVEL.info))
      .child(v_flex().id("toast-content").flex_1().min_w(0).gap(5).overflow_hidden()
        .child(text(login ? `${login[1]} needs a login: run` : session?.title ?? p.title ?? "")
          .tooltip(session?.title ?? p.title ?? "")
          .when(Boolean(session), el => el.font_semibold().text_size(12).text_color(t.foreground))
          .when(!session, el => el.font_semibold().text_size(13).text_color(t.foreground)))
        .when(!login && Boolean(body), el => el.child(text(body)
          .text_size(12).text_color(MUTED)))
        .when(Boolean(login), el => el.child(h_flex().gap(8).items_center()
          .child(div().flex_1().min_w(0).truncate().tooltip(command).text_size(12).text_color(MUTED).child(command))
          .child(div().id("toast-login-copy").flex_none().px(6).py(3).rounded(4).bg("#102a3d")
            .text_size(12).text_color(t.foreground).cursor_pointer().hover(s => s.bg("#15394f"))
            .on_click((_e, cx) => {
              cx.stop_propagation();
              cx.write_to_clipboard(command);
              this.copied = true;
              cx.notify();
            })
             .child(this.copied ? "Copied" : "Copy"))))));
  }
}
