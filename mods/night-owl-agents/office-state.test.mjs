import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { OfficeState } from "./office-state.js";

const morning = new Date(2026, 11, 5, 10).getTime();
const agent = status => ({ address: "a", status, space_name: "Home" });

test("office counts completed work once and keeps events for its ticker", () => {
  const office = new OfficeState();
  office.update([agent("working")], morning);
  assert.equal(office.update([agent("done")], morning + 120000).shipped, 1);
  assert.equal(office.today.workMs, 120000);
  office.update([agent("idle")], morning + 150000);
  assert.equal(office.today.shipped, 1);
  assert.equal(office.events[0].kind, "shipped");
});

test("waiting for input is not counted as completed work", () => {
  const office = new OfficeState();
  office.update([agent("working")], morning);
  office.update([agent("blocked")], morning + 60000);
  assert.equal(office.today.shipped, 0);
  assert.equal(office.today.bySpace.Home, 60000);
  assert.equal(office.events[0].kind, "needs");
});

test("day rollover limits work to today and does not modify the old layout's data", () => {
  const saved = { day: "2026-12-04", shipped: 8, workMs: 5000, bySpace: {} };
  const office = new OfficeState(saved);
  office.update([agent("working")], new Date(2026, 11, 4, 23, 59).getTime());
  office.update([agent("idle")], new Date(2026, 11, 5, 0, 1).getTime());
  assert.equal(office.today.day, "2026-12-05");
  assert.equal(office.today.shipped, 1);
  assert.equal(office.today.workMs, 60000);
  assert.equal(saved.shipped, 8);
});

test("the office illustration is preserved except for theme-owned colors and scalable label typography", async () => {
  const copied = await readFile(new URL("./scene.js", import.meta.url), "utf8");
  // Undo only the allowed palette seam before checking the original artwork snapshot.
  const originalArt = copied.replace('import { theme } from "herdr";\n', "")
    .replace('import { textSize } from "./typography.js";\n', "")
    .replace(/textSize\(([^()]*)\)/g, "$1")
    .replace("  const blockedColor = theme().blocked;\n", "")
    .replaceAll("blockedColor", '"#ef5350"');
  assert.equal(createHash("sha256").update(originalArt).digest("hex"),
    "3b5b6e81daa722ac937f719d3fff5c7be0198e3f0bdc64385fd0473b9f9af879");
});

test("Night Owl owns the needs-you color without recoloring the terminal ANSI palette", async () => {
  const palette = JSON.parse(await readFile(new URL("../../themes/night-owl.json", import.meta.url), "utf8"));
  assert.equal(palette.colors.blocked, "#ff5370");
  assert.equal(palette.ansi[1], "#ef5350");
  assert.equal(palette.ansi[11], "#ffeb95");
});
