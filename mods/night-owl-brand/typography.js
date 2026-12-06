import { settings } from "herdr";

// The saved Pixel HQ appearance uses a 12px terminal font.
// Mods are independently installable and cannot import sibling mod folders.
// Sidebar text is 11/12 of the saved scale; terminal and workspace text stay unchanged.
export function textSize(baseline) {
  const fontSize = Number(settings()?.font_size);
  return baseline * (Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12) / 12 * 11 / 12;
}
