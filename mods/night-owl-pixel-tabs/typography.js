import { settings } from "herdr";

// The saved Pixel HQ appearance uses a 12px terminal font.
// Mods are independently installable and cannot import sibling mod folders.
// Tab-bar text matches the 11px appearance at a 12px terminal setting.
export function textSize(baseline) {
  const fontSize = Number(settings()?.font_size);
  return baseline * (Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12) / 12 * 11 / 12;
}
