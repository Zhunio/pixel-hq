// Pixel HQ text is frozen at its 12px-terminal snapshot, so changing the
// terminal font size in Settings never resizes pane-header text.
// Mods are independently installable and cannot import sibling mod folders.
export function textSize(baseline) {
  return baseline;
}
