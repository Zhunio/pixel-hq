// Pixel HQ text is frozen at its 12px-terminal snapshot, so changing the
// terminal font size in Settings never resizes sidebar, office or tab text.
// Mods are independently installable and cannot import sibling mod folders.
// Sidebar text uses the original 11px scale, rounded to whole pixels.
export function textSize(baseline) {
  return Math.round(baseline * 11 / 12);
}
