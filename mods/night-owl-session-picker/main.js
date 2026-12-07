// A small launcher keeps the existing layout-scoped mod.open binding. Rendering
// stays inside Spaces' sandbox, where its real sidebar components are available.
import { View, div } from "gpui-kit";
import { checking, props, closeOverlay, openOverlay, shared, setShared } from "herdr";

export default class SessionPickerLauncher extends View {
  init() {
    if (checking()) return;
    closeOverlay(props().overlay);
    const previous = shared("pixel-hq.picker.overlay");
    if (typeof previous === "string") closeOverlay(previous);
    const overlay = openOverlay({
      mod: "night-owl-spaces", props: { picker: true },
      kind: "dialog", width: 720, height: 680,
    });
    setShared("pixel-hq.picker.overlay", overlay);
  }

  render() {
    return div();
  }
}
