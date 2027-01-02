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
require("./preview/iphone.cjs");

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
  assert.ok(await page.isHidden("#control-backgroundLight"));
  assert.ok(await page.isVisible("#blur"));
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
  await page.press("#pause", "Enter");
  assert.equal(await page.isVisible("#pause"), false);
  assert.ok(await page.locator("#wallpaper:focus").count());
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

test("Pages keeps glass controls solid when the preset request fails", async (t) => {
  const page = await open(t);
  let requests = 0;
  await page.route("**/glasskit-preset.css", (route) => {
    requests++;
    return route.abort();
  });
  await visit(page, "gradient-ribbons?theme=light");
  for (const solid of ["rgb(245, 249, 252)", "rgb(23, 36, 50)"]) {
    const colors = await page
      .locator(".glass-card--glow, #theme")
      .evaluateAll((cards) => cards.map((card) => getComputedStyle(card).backgroundColor));
    assert.deepEqual(colors, Array(16).fill(solid));
    await page.click("#theme");
  }
  assert.equal(requests, 1);
});

test("GlassKitPreset scales the panel and nested picker and respects transparency preferences", async (t) => {
  const page = await open(t);
  const requests = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/glasskit-preset.css")) requests.push(request.url());
  });
  await visit(page, "gradient-ribbons?theme=light");
  const preset = page.locator('link[href$="/glasskit-preset.css"]');
  assert.deepEqual(requests, [await preset.getAttribute("href")]);
  assert.ok(await preset.evaluate((link) => link.sheet !== null));
  const filters = () =>
    page.evaluate(() => {
      const cards = [...document.querySelectorAll(".glass-card--glow")].map(
        (el) => getComputedStyle(el).backdropFilter
      );
      const picker = getComputedStyle(
        document.querySelector("#wallpaper"),
        "::picker(select)"
      ).backdropFilter;
      return { cards, picker };
    });
  for (const width of [800, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const { cards, picker } = await filters();
    assert.equal(cards.length, 15);
    assert.equal(await page.locator(".picker > svg").count(), 0);
    assert.equal(await page.locator("#panel footer .glass-btn--sm").count(), 3);
    assert.deepEqual(
      await page.locator("#panel, dialog.glass-card, .signature").evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).borderRadius)
      ),
      ["20px", "20px", "20px", "999px"]
    );
    const signature = await page.locator(".signature").boundingBox();
    const panel = await page.locator("#panel").boundingBox();
    assert.ok(Math.abs(signature.x + signature.width / 2 - width / 2) < 1);
    assert.equal(844 - signature.y - signature.height, 16);
    assert.ok(signature.y >= panel.y + panel.height);
    const link = page.locator(".signature a");
    assert.equal(await link.getAttribute("href"), "https://github.com/forbish/dynamic-backgrounds");
    assert.deepEqual(await link.boundingBox(), signature);
    assert.match(await link.innerText(), /^forbish\/dynamic-backgrounds - v\d+\.\d+\.\d+$/);
    const tint = (selector = "#panel") =>
      page.locator(selector).evaluate((p) => getComputedStyle(p).backgroundColor);
    async function checkActions(info) {
      assert.equal(await page.locator("#panel").evaluate((panel) =>
        getComputedStyle(panel).getPropertyValue("--gl-color-info").trim()
      ), info);
      const fonts = await page.locator("#pause, footer button, .slider-head label, .glass-toggle__label")
        .evaluateAll((items) => items.map((item) => {
          const style = getComputedStyle(item);
          return [style.fontFamily, style.fontSize].join(" ");
        }));
      assert.equal(new Set(fonts).size, 1);
      assert.notEqual(await tint("#reset"), await tint("#export"));
      await page.waitForFunction(() =>
        getComputedStyle(document.querySelector("#shuffle")).backgroundColor ===
        getComputedStyle(document.querySelector("#panel")).backgroundColor
      );
      assert.ok(await page.locator("#panel footer button svg").evaluateAll((icons) =>
        icons.every((icon) => getComputedStyle(icon).stroke === getComputedStyle(icon.parentElement).color)
      ));
    }
    await checkActions("#aef7ff");
    assert.equal(await tint("#theme"), "rgba(255, 176, 32, 0.26)");
    for (const filter of cards) {
      assert.match(filter, /^blur\((10|2\.5)px\)/);
      assert.ok(filter.includes("brightness(1.01) saturate(2)"));
    }
    assert.ok(picker.startsWith("blur(2.5px)"));
    await page.click("#theme");
    const dark = await page.locator("#panel").evaluate((panel) => getComputedStyle(panel).backdropFilter);
    assert.ok(dark.startsWith("blur(10px)"));
    assert.ok(dark.includes("brightness(0.6767) saturate(2)"));
    assert.equal(await tint("#theme"), "rgba(107, 61, 190, 0.3)");
    await checkActions("#00618c");
    await page.click("#theme");
  }
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await page.click("#theme");
    const { cards, picker } = await filters();
    for (const filter of [...cards, picker]) assert.equal(filter, "none");
    assert.match(await page.locator("#panel").evaluate((p) => getComputedStyle(p).backgroundColor), /^rgb\(/);
  }
});

test("forced colours preserve slider tracks, the ray pad and exact swatch colours", async (t) => {
  const page = await gallery(t, "shape-bokeh?palette=custom&low=%23ff0099&starburst=70", {
    forcedColors: "active",
  });
  const style = (selector, key) =>
    page
      .locator(selector)
      .first()
      .evaluate((el, k) => getComputedStyle(el)[k], key);
  assert.equal(await style("#panel", "backdropFilter"), "none");
  for (const selector of [".track", "#control-starburst", "#control-origin"]) {
    assert.notEqual(await style(selector, "backgroundImage"), "none");
  }
  assert.equal(await style('[data-key="low"] button', "backgroundColor"), "rgb(255, 0, 153)");
});

test("a held key previews each step and saves the final value when released", async (t) => {
  const page = await gallery(t, "shape-bokeh?starburst=10&count=1");
  await page.focus("#control-starburst");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  assert.equal(await page.inputValue("#control-starburst"), "12");
  assert.match(await page.evaluate(() => location.hash), /starburst=11\b/);
  await page.keyboard.up("ArrowRight");
  assert.match(await page.evaluate(() => location.hash), /starburst=12\b/);
});

test("Kaleidoscope caps older blur bookmarks and retains quarter pixels", async (t) => {
  const page = await gallery(t, "kaleidoscope?theme=light&folds=14&layers=20&blur=24");
  assert.equal(await page.inputValue("#blur-radius"), "3");
  const field = page.locator("#blur-options .glass-input");
  assert.equal(await field.inputValue(), "3");
  await field.fill("1.25");
  await field.press("Tab");
  assert.equal(await page.inputValue("#blur-radius"), "1.25");
  await page.reload();
  assert.equal(await page.inputValue("#blur-radius"), "1.25");
});

test("zero drift flattens bounds without changing the ray pad and restores the previous ranges", async (t) => {
  const page = await open(t);
  for (const name of renderers) {
    await visit(page, name + "?speed=5-250&scale=55-145");
    await page.waitForSelector("#control-drift");
    const drift = page.locator("#control-drift");
    if (name === "canyon-flow" || name === "viridian") {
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
  const pick = page.locator(".swatch button").first();
  await pick.press("Enter");
  await page.keyboard.press("Escape");
  assert.ok(await pick.evaluate((button) => button === document.activeElement));
  await page.selectOption("#wallpaper", "shape-field");
  await page.waitForSelector("#control-motion");
  await page.selectOption("#wallpaper", "shape-bokeh");
  assert.equal(await page.inputValue("#control-scale"), "125");
  await page.fill("#control-drift", "100");
  assert.equal(await page.inputValue("#control-scale-min"), "55");
  assert.equal(await page.inputValue("#control-scale-max"), "145");
});
