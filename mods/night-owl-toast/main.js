// Pixel HQ's Night Owl notifications. Preserve the shipped toast's actions,
// login-copy flow and content sizing; Herdr still owns delivery and timeouts.
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, run, theme } from "herdr";

const LEVEL = { error: "#ff5370", warning: "#ffeb95", success: "#addb67", info: "#82aaff" };
const MUTED = "#7e93a8";

export default class Toast extends View {
  render() {
    const t = theme();
    const p = props() ?? {};
    const login = /^([a-z0-9][a-z0-9_.-]{0,31}) needs login; run hc machine login \1$/.exec(p.body ?? "");
    const command = login ? `hc machine login ${login[1]}` : null;
    const text = value => p.fitHeight
      ? div().child(value)
      : div().truncate().child(typeof value === "string" ? value.split("\n", 1)[0] : value);
    return h_flex().id("night-owl-toast")
      .when(p.fitHeight, el => el.w_full().min_h(70).flex_none().py(12))
      .when(!p.fitHeight, el => el.size_full())
      .px(18).gap(12).items_center().rounded(8).border_2().border_color(LEVEL.info)
      .bg(t.background).cursor_pointer().hover(s => s.bg("#0b2942"))
      .on_click(() => {
        if (p.action?.name) run(p.action.name, p.action.args ?? {});
        closeOverlay(p.overlay);
      })
      .child(p.icon ? image(p.icon).w(18).h(18).flex_none()
        : div().id("toast-level").size(8).rounded(4).flex_none().bg(LEVEL[p.level] ?? LEVEL.info))
      .child(v_flex().flex_1().overflow_hidden()
        .child(text(login ? `${login[1]} needs a login: run` : p.title ?? "")
          .font_semibold().text_size(13).text_color(t.foreground))
        .when(!login && Boolean(p.body), el => el.child(text(p.body).text_size(12).text_color(MUTED)))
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
            .child(this.copied ? "Copied" : "Copy")))));
  }
}
