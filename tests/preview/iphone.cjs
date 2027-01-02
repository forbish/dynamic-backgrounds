const { test } = require("node:test");
const assert = require("node:assert/strict");
const { devices } = require("playwright-core");
const { gallery, open, visit } = require("./fixture.cjs");

const phone = devices["iPhone 13"];
const settle = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      )
  );

for (const theme of ["light", "dark"]) {
  test("iPhone gallery keeps keyboard focus through rotation in " + theme, async (t) => {
    const page = await gallery(t, "shape-bokeh?starburst=70&seed=1234&theme=" + theme, phone);
    const field = page.locator("#panel input:is([type=text],[type=number]):visible").last();
    await field.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const original = await field.elementHandle();
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [320, 450],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(
        ([w, h]) => innerWidth === w && innerHeight === h && visualViewport.scale === 1,
        [width, height]
      );
      await settle(page);
      await page.evaluate(() => {
        dispatchEvent(new Event("resize"));
        requestAnimationFrame(() => scrollTo(0, 0));
      });
      await settle(page);
      const result = await original.evaluate((el) => {
        const ring = el.closest(".bounds-head label") || el;
        const rect = ring.getBoundingClientRect();
        const panel = el.closest("#panel").getBoundingClientRect();
        const frame = document.querySelector("iframe").getBoundingClientRect();
        return {
          focus: el === document.activeElement && el.matches(":focus-visible"),
          ring:
            parseFloat(getComputedStyle(ring).outlineWidth) > 0 &&
            rect.top >= panel.top + 5 &&
            rect.bottom <= Math.min(panel.bottom, innerHeight) - 5 &&
            rect.left >= panel.left + 5 &&
            rect.right <= panel.right - 5,
          edges: frame.top <= -96 && frame.bottom >= innerHeight + 128,
          offset: scrollY,
        };
      });
      assert.deepEqual(result, { focus: true, ring: true, edges: true, offset: 96 }, String(width));
    }

    // A software keyboard can shrink just the visual viewport at the panel's scroll limit.
    await original.evaluate((el) => {
      const panel = el.closest("#panel");
      panel.scrollTop = panel.scrollHeight;
      Object.defineProperty(visualViewport, "height", { configurable: true, value: 500 });
      visualViewport.dispatchEvent(new Event("resize"));
    });
    await settle(page);
    const visible = await original.evaluate((el) => {
      const rect = (el.closest(".bounds-head label") || el).getBoundingClientRect();
      const panel = el.closest("#panel").getBoundingClientRect();
      return (
        el === document.activeElement &&
        el.matches(":focus-visible") &&
        rect.top >= panel.top + 5 &&
        rect.bottom <= Math.min(panel.bottom, visualViewport.height) - 5 &&
        scrollY === 96
      );
    });
    assert.ok(visible, "last field and focus ring clear the keyboard");
  });
}

test("iPhone gallery leaves zoom alone and restores the reserve on return", async (t) => {
  const page = await open(t, phone);
  await page.addInitScript(() => {
    window.zoom = 2;
    Object.defineProperty(visualViewport, "scale", { configurable: true, get: () => window.zoom });
  });
  await visit(page, "kaleidoscope");
  await settle(page);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.evaluate(() => {
    window.zoom = 1;
    visualViewport.dispatchEvent(new Event("resize"));
    requestAnimationFrame(() => {
      window.zoom = 2;
      scrollTo(0, 0);
    });
  });
  await settle(page);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.evaluate(() => {
    window.zoom = 1;
    visualViewport.dispatchEvent(new Event("resize"));
  });
  await settle(page);
  assert.equal(await page.evaluate(() => scrollY), 96);
});

test("iPhone gallery follows new focus and restores the wallpaper after Back", async (t) => {
  const page = await gallery(t, "shape-bokeh", phone);
  await page.locator("#panel input:visible").last().focus();
  await page.evaluate(() => {
    dispatchEvent(new Event("resize"));
    requestAnimationFrame(() => document.querySelector("#wallpaper").focus());
  });
  await settle(page);
  assert.equal(await page.evaluate(() => document.activeElement.id), "wallpaper");
  assert.ok(await page.locator("#wallpaper").evaluate((el) => el.getBoundingClientRect().top > 60));
  await page.goto("about:blank");
  await page.goBack();
  await page.waitForSelector("#export:enabled");
  await page.waitForFunction(() => scrollY === 96);
});
