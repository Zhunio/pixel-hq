import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const mods = ["night-owl-pane", "night-owl-brand", "night-owl-pixel-tabs", "night-owl-spaces", "night-owl-agents"];

for (const mod of mods) {
  test(`${mod} keeps text at the 12px-terminal snapshot regardless of terminal font size`, async () => {
    const source = await readFile(new URL(`../${mod}/typography.js`, import.meta.url), "utf8");
    assert.ok(!source.includes("settings"), "text size must not read live terminal settings");
    const context = vm.createContext({});
    const module = new vm.SourceTextModule(source, { context });
    await module.link(() => { throw new Error("typography.js must not import anything"); });
    await module.evaluate();
    const { textSize } = module.namespace;
    const expected = value => mod === "night-owl-pane" ? value
      : ["night-owl-spaces", "night-owl-agents"].includes(mod) ? Math.round(value * 11 / 12)
      : value * 11 / 12;
    assert.equal(textSize(11), expected(11));
    assert.equal(textSize(12), expected(12), "sidebar and tabs match 11px while pane headers remain unchanged");
  });
}

for (const mod of ["night-owl-spaces", "night-owl-agents"]) {
  test(`${mod} rounds headings and agent labels to whole pixels`, async () => {
    const { textSize } = await import(`../${mod}/typography.js`);
    assert.deepEqual(
      [7.5, 10, 11, 11.5, 12, 12.5, 13, 18].map(textSize),
      [7, 9, 10, 11, 11, 11, 12, 17],
    );
  });
}

test("fixed font sizes are explicit space/session labels or clipped pixel stencils", async () => {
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
        if (["night-owl-spaces/main.js", "night-owl-spaces/agents.js"].includes(file) && line.includes(".text_size(12)")) continue;
        fixed.push(file);
        assert.ok(line.includes(".line_height("), `${file}: fixed font must be a clipped pixel stencil`);
      }
    }
  }
  assert.deepEqual(fixed.sort(), ["night-owl-pane/main.js", "night-owl-pixel-tabs/main.js", "night-owl-spaces/avatars.js"]);
});
