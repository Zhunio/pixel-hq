import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const mods = ["night-owl-pane", "night-owl-brand", "night-owl-pixel-tabs", "night-owl-spaces", "night-owl-agents"];

for (const mod of mods) {
  test(`${mod} follows live font settings with the sidebar/tab reduction and without double-applying zoom`, async () => {
    const preferences = { font_size: 12, zoom: 1 };
    const context = vm.createContext({});
    const module = new vm.SourceTextModule(await readFile(new URL(`../${mod}/typography.js`, import.meta.url), "utf8"), { context });
    await module.link(() => new vm.SyntheticModule(["settings"], function() {
      this.setExport("settings", () => preferences);
    }, { context }));
    await module.evaluate();
    const { textSize } = module.namespace;
    const expected = value => mod === "night-owl-pane" ? value : value * 11 / 12;
    assert.equal(textSize(11), expected(11));
    assert.equal(textSize(12), expected(12), "at 12px, sidebar and tabs match 11px while pane headers remain unchanged");
    preferences.font_size = 18;
    assert.equal(textSize(11), expected(16.5));
    preferences.zoom = 1.5;
    assert.equal(textSize(11), expected(16.5));
    preferences.font_size = 8;
    assert.equal(textSize(12), expected(8));
    for (const invalid of [undefined, null, 0, -1, "invalid", Infinity]) {
      preferences.font_size = invalid;
      assert.equal(textSize(11), expected(11));
    }
  });
}

test("remaining fixed font sizes draw clipped pixel stencils rather than readable UI labels", async () => {
  const files = [
    "night-owl-pane/main.js", "night-owl-brand/main.js", "night-owl-pixel-tabs/main.js",
    "night-owl-spaces/main.js", "night-owl-spaces/agents.js", "night-owl-spaces/avatars.js",
    "night-owl-agents/office.js", "night-owl-agents/scene.js",
  ];
  const fixed = [];
  for (const file of files) {
    const source = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
    for (const line of source.split("\n")) {
      if (line.includes(".text_size(") && !line.includes(".text_size(textSize(")) {
        fixed.push(file);
        assert.ok(line.includes(".line_height("), `${file}: fixed font must be a clipped pixel stencil`);
      }
    }
  }
  assert.deepEqual(fixed.sort(), ["night-owl-pane/main.js", "night-owl-pixel-tabs/main.js", "night-owl-spaces/avatars.js"]);
});
