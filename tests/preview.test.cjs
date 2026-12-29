const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const { gallery, open, visit, renderers, download, exportConfig } = require("./preview/fixture.cjs");

// One browser and one staged Pages site for all suites.
require("./preview/exports.cjs");
require("./preview/rendering.cjs");
require("./preview/animation.cjs");
require("./preview/colours.cjs");
require("./preview/bokeh.cjs");

test("file bookmarks survive switching, Back and CSS fallback", async (t) => {
  const page = await open(t, { offline: true });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === "webgl" ? null : get.call(this, name, ...args);
    };
  });
  await page.goto(pathToFileURL(resolve("index.html")).href + "#paper-contours?overlap=100&tension=1-30");
  await page.waitForSelector("#control-count");
  assert.equal(await page.isChecked("#curved"), true);
  assert.equal(await page.isVisible("#control-overlap"), false);
  await page.selectOption("#wallpaper", "shape-field");
  await page.waitForSelector("#control-motion", { state: "attached" });
  await page.click("#export");
  assert.ok((await download(page)).includes('src="file:'));
  await page.keyboard.press("Escape");
  await page.goBack();
  await page.waitForSelector("#curved");
  assert.equal(await page.inputValue("#wallpaper"), "shape-canvas");
  assert.match(page.url(), /tension=1-30/);
  assert.match(page.url(), /overlap=100/);
  assert.ok(await page.isChecked("#curved"));
  await page.goto(pathToFileURL(resolve("index.html")).href + "#paper-facets");
  await page.waitForFunction(() => location.hash === "#shape-canvas");
  assert.equal(await page.isChecked("#curved"), false);
  const standalone = pathToFileURL(resolve("shape-canvas/index.html")).href;
  for (const [query, types] of [
    ["", ["line", "corner", "vertex", "trapezium"]],
    ["?curved=1", ["arc", "bend", "cove", "fork", "circle"]],
  ]) {
    await page.goto(standalone + query);
    await page.waitForSelector(".imprint", { state: "attached" });
    const shapes = await page.locator(".imprint").evaluateAll((nodes) => nodes.map((el) => el.classList[1]));
    assert.ok(shapes.every((shape) => types.includes(shape)));
  }
});

test("the last shape stays active until another is selected", async (t) => {
  const page = await gallery(t, "shape-canvas?shapes=line&curved=1");
  const line = page.getByRole("button", { name: "Line", exact: true });
  await line.waitFor();
  assert.ok(await line.isDisabled());
  await line.press("Space");
  assert.equal(await line.getAttribute("aria-pressed"), "true");
  await page.click("#curved");
  assert.ok(await line.isDisabled());
  const corner = page.getByRole("button", { name: "Corner" });
  await corner.click();
  await line.click();
  assert.ok(await corner.isDisabled());
  assert.match(page.url(), /shapes=corner/);
});

test("empty shape bookmarks restore defaults while preserving zero and fixed bounds", async (t) => {
  const page = await gallery(t, "shape-canvas?shapes=&wide=0&depth=0&count=24&curved=0");
  assert.deepEqual(await exportConfig(page), { wide: 0, depth: [0, 0] });
  await page.click("#reset");
  await page.click("#export");
  assert.ok(!(await page.inputValue("#snippet")).includes("data-config"));
});

test("a reduced-motion user can clear a bookmarked pause without losing other overrides", async (t) => {
  const page = await gallery(t, "shape-field?paused=1&count=0");
  await page.click("#pause");
  assert.equal(await page.isVisible("#pause"), false);
  assert.equal(new URL(page.url()).hash, "#shape-field?count=0");
  await page.click("#export");
  assert.ok((await page.inputValue("#snippet")).includes(`data-config='{"count":0}'`));
});

test("range diamonds reflect the renderer's live samples and ignore fixed ranges", async (t) => {
  const page = await open(t);
  for (const [hash, expected] of [
    ["gradient-ribbons?speed=10-200&scale=75-150&thickness=50-170", { speed: 1, scale: 1, thickness: 1 }],
    ["kaleidoscope?speed=50-250&hue=20-250&scale=100", { speed: 1, hue: 1, scale: 0 }],
    ["shape-field?count=3&speed=40-100&depth=20-100&scale=50-150", { speed: 4, depth: 3, scale: 3 }],
    ["shape-canvas?count=6&wide=2", { speed: 6, scale: 6, depth: 6, feather: 6, tension: 1, colour: 1 }],
    ["shape-bokeh?count=4&starburst=50", { speed: 4, scale: 4, blur: 4, burstScale: 4 }],
  ]) {
    await visit(page, hash);
    await page.waitForFunction(
      (expected) =>
        Object.entries(expected).every(([key, count]) => {
          const layer = document.querySelector('[data-key="' + key + '"] .samples');
          return layer && layer.childElementCount === count;
        }),
      expected
    );
    assert.ok(
      await page.locator(".samples i").evaluateAll((items) =>
        items.every((item) => {
          const x = parseFloat(item.style.left);
          return x >= 0 && x <= 100 && getComputedStyle(item).pointerEvents === "none";
        })
      )
    );
  }
  await page.fill("#control-starburst", "0");
  await page.waitForFunction(() => !document.querySelector('[data-key="burstScale"] .samples i'));
});

test("Kaleidoscope diamonds advance only while the preview is playing", async (t) => {
  const page = await gallery(t, "kaleidoscope?speed=50-250&seed=123", { reducedMotion: "no-preference" });
  const selector = '[data-key="speed"] .samples i';
  const marker = page.locator(selector);
  const position = () => marker.evaluate((el) => el.style.left);
  const start = await position();
  await page.waitForFunction(([s, x]) => document.querySelector(s).style.left !== x, [selector, start]);
  await page.click("#pause");
  await page.waitForTimeout(300);
  const paused = await position();
  await page.waitForTimeout(450);
  assert.equal(await position(), paused);
});

test("gallery starts open and the settings button hides and restores controls", async (t) => {
  const page = await gallery(t, "kaleidoscope?theme=light&hue=0-360");
  await page.waitForSelector('[data-key="hue"] .samples i');
  assert.equal(await page.getAttribute("#settings", "aria-expanded"), "true");
  await page.click("#settings");
  assert.ok(await page.isHidden("#panel"));
  await page.click("#settings");
  assert.ok(await page.isVisible("#control-hue-max"));
});

test("Kaleidoscope caps older blur bookmarks and retains quarter pixels", async (t) => {
  const page = await gallery(t, "kaleidoscope?theme=light&folds=14&layers=20&blur=24");
  assert.equal(await page.inputValue("#control-blur"), "3");
  await page.fill("#control-blur", "1.25");
  await page.reload();
  assert.equal(await page.inputValue("#control-blur"), "1.25");
});

test("zero drift flattens bounds without changing the ray pad and restores the previous ranges", async (t) => {
  const page = await open(t);
  for (const name of renderers) {
    await visit(page, name + "?speed=5-250&scale=55-145");
    await page.waitForSelector("#control-drift");
    const drift = page.locator("#control-drift");
    if (name === "canyon-flow") {
      await drift.fill("0");
      assert.equal(await page.inputValue("#control-speed"), "75");
      continue;
    }
    const before = await page.inputValue("#control-speed-min");
    await drift.fill("0");
    assert.equal(await page.locator(".bounds").count(), 0);
    if (name === "shape-bokeh") assert.ok(await page.isVisible(".pad"));
    await page.fill("#control-scale", "125");
    const config = await exportConfig(page);
    assert.deepEqual(config.scale, [125, 125]);
    assert.equal(config.drift, 0);
    await drift.fill("200");
    assert.equal(await page.inputValue("#control-speed-min"), before);
    assert.equal(await page.inputValue("#control-scale-min"), name === "gradient-ribbons" ? "70" : "55");
    assert.equal(await page.inputValue("#control-scale-max"), name === "gradient-ribbons" ? "135" : "145");
  }
});

test("double click resets one slider or both handles without resetting other edits", async (t) => {
  const page = await gallery(t, "shape-field?scale=50-120&grain=25&count=3");
  await page.waitForSelector('[data-key="grain"].changed');
  await page.locator("#control-grain").dblclick();
  assert.equal(await page.inputValue("#control-grain"), "100");
  await page.locator('[data-key="scale"] .track').dblclick();
  assert.equal(await page.inputValue("#control-scale-min"), "100");
  assert.equal(await page.inputValue("#control-scale-max"), "100");
  assert.equal(await page.inputValue("#control-count"), "3");
  assert.equal(await page.locator("#ranges .changed").count(), 1);
});

test("fixed sliders retain their bounds across picker cancellation and background changes", async (t) => {
  const page = await gallery(t, "shape-bokeh?palette=custom&scale=55-145");
  await page.fill("#control-drift", "0");
  await page.fill("#control-scale", "125");
  await page.click(".swatch button");
  await page.click("#colour-cancel");
  await page.selectOption("#wallpaper", "shape-field");
  await page.waitForSelector("#control-motion");
  await page.selectOption("#wallpaper", "shape-bokeh");
  assert.equal(await page.inputValue("#control-scale"), "125");
  await page.fill("#control-drift", "100");
  assert.equal(await page.inputValue("#control-scale-min"), "55");
  assert.equal(await page.inputValue("#control-scale-max"), "145");
});
