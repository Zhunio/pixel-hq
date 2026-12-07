// Pixel HQ text is frozen at its 12px-terminal snapshot, so changing the
// terminal font size in Settings never resizes sidebar, office or tab text.
// Mods are independently installable and cannot import sibling mod folders.
// Sidebar and tab text are 11/12 of each baseline (the original 11px look).
export function textSize(baseline) {
  return baseline * 11 / 12;
}
