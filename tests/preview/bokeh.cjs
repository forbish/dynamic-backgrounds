const { test } = require("node:test");
const assert = require("node:assert/strict");
const { gallery, open, visit, exportConfig } = require("./fixture.cjs");

test("zero drift freezes focus while lights move and scale edits still apply", async (t) => {
  // Only one moving light is needed here, especially on software WebGL runners.
  const page = await gallery(t, "shape-bokeh?seed=37&count=1&drift=0&scale=60&blur=40", {
    reducedMotion: "no-preference",
  });
  const frame = page.frames().at(-1);
  await frame.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl");
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    const lights = gl.getUniformLocation(program, "lights[0]");
    window.firstLight = () => gl.getUniform(program, lights);
  });
  await frame.waitForFunction(() => Math.abs(firstLight()[3] - 0.4) < 0.0001);
  const [x, , radius, blur] = await frame.evaluate(() => Array.from(firstLight()));
  await frame.waitForFunction((previous) => firstLight()[0] !== previous, x);
  assert.deepEqual(await frame.evaluate(() => Array.from(firstLight()).slice(2)), [radius, blur]);
  await page.fill("#control-scale", "120");
  await frame.waitForFunction((expected) => Math.abs(firstLight()[2] - expected) < 0.00001, 2 * radius);
});

test("Bokeh uses a smaller lighting buffer only for soft circles", async (t) => {
  const page = await open(t);
  await page.addInitScript(() => {
    const gl = WebGLRenderingContext.prototype;
    const draw = gl.drawArrays;
    let width;
    gl.drawArrays = function (...args) {
      draw.apply(this, args);
      if (this.getParameter(this.FRAMEBUFFER_BINDING)) width = this.getParameter(this.VIEWPORT)[2];
      else {
        window.lightRatio = (width || this.drawingBufferWidth) / this.drawingBufferWidth;
        width = 0;
      }
    };
  });
  await visit(page, "shape-bokeh?seed=123&paused=1");
  const frame = page.frames().at(-1);
  const ratio = (target) => frame.waitForFunction((n) => window.lightRatio === n, target);
  await ratio(0.5);
  await page.fill("#control-starburst", "25");
  await ratio(1);
  await page.fill("#control-starburst", "0");
  await ratio(0.5);
  await page.selectOption("#control-aperture", "star");
  await ratio(1);
});

test("Shape Bokeh grain changes the rendered texture on a paused scene", async (t) => {
  const page = await open(t);
  await page.addInitScript(() => {
    const draw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...args) {
      draw.apply(this, args);
      const pixels = new Uint8Array(64 * 64 * 4);
      this.readPixels(100, 100, 64, 64, this.RGBA, this.UNSIGNED_BYTE, pixels);
      window.sample = pixels.filter((_, i) => i % 4 === 0);
      window.grain = this.getUniform(
        this.getParameter(this.CURRENT_PROGRAM),
        this.getUniformLocation(this.getParameter(this.CURRENT_PROGRAM), "style")
      )[3];
    };
  });
  await visit(
    page,
    "shape-bokeh?theme=dark&paused=1&speed=5-300&scale=10-150&blur=0&count=48&glow=200&colour=0&grain=0"
  );
  await page.waitForSelector("#control-grain");
  const frame = page.frames().find((f) => f.url().includes("/shape-bokeh/"));
  async function sample(value) {
    await page.fill("#control-grain", String(value));
    await frame.waitForFunction((n) => Math.abs(window.grain * 100 - n) < 0.01, value);
    return frame.evaluate(() => Array.from(window.sample));
  }
  const clean = await sample(0);
  const difference = (pixels) =>
    pixels.reduce((sum, p, i) => sum + Math.abs(p - clean[i]), 0) / pixels.length;
  const normal = difference(await sample(70));
  const strong = difference(await sample(200));
  assert.ok(normal > 0.5 && normal < 4, "default grain delta " + normal);
  assert.ok(strong > 9, "maximum grain delta " + strong);
  assert.deepEqual(await sample(0), clean);
});

test("Bokeh apertures, corner radius and starburst survive bookmarks and export", async (t) => {
  const page = await gallery(t, "shape-bokeh?paused=1&blur=0&aperture=72");
  const aperture = page.locator("#control-aperture");
  const radius = page.locator("#control-radius");
  assert.equal(await aperture.inputValue(), "circle");
  assert.ok(await radius.isHidden());
  await aperture.selectOption("square");
  await radius.fill("42");
  await page.fill("#control-starburst", "60");
  await page.reload();
  await aperture.waitFor({ state: "attached" });
  assert.equal(await aperture.inputValue(), "square");
  assert.equal(await radius.inputValue(), "42");
  assert.equal(await page.inputValue("#control-starburst"), "60");
  const points = page.locator("#control-points");
  assert.ok(await points.isHidden());
  await aperture.selectOption("star");
  assert.equal(await points.inputValue(), "5");
  await points.fill("7");
  assert.equal(await radius.inputValue(), "42");
  await page.reload();
  await points.waitFor({ state: "attached" });
  assert.equal(await aperture.inputValue(), "star");
  assert.equal(await points.inputValue(), "7");
  await aperture.selectOption("heart");
  assert.ok(await points.isHidden());
  assert.ok(await radius.isHidden());
  const config = await exportConfig(page);
  assert.deepEqual(config, { aperture: "heart", starburst: 60, paused: true, blur: [0, 0] });
});

test("Bokeh exports independent rays at zero light scale and maximum colour", async (t) => {
  const page = await gallery(t, "shape-bokeh?scale=0&burstScale=35-200&origin=ne&starburst=100&colour=400");
  const config = await exportConfig(page);
  assert.deepEqual(config, {
    scale: [0, 0],
    burstScale: [35, 200],
    origin: [62, 62],
    starburst: 100,
    palette: "paper",
    colour: 400,
  });
});

test("ray pad clamps drags, preserves signed coordinates and centres", async (t) => {
  const page = await gallery(t, "shape-bokeh?starburst=100&origin=nw");
  const pad = page.locator("#control-origin");
  const coords = () =>
    page.locator(".axes input").evaluateAll((inputs) => inputs.map((i) => i.valueAsNumber));
  await pad.scrollIntoViewIfNeeded();
  assert.deepEqual(await coords(), [-62, 62]);
  const { x, y, width } = await pad.boundingBox();
  await page.mouse.move(x + width / 2, y + width / 2);
  await page.mouse.down();
  await page.mouse.move(x - width, y + width * 2);
  await page.mouse.up();
  const pair = await coords();
  assert.ok(pair.every((n) => n < 0) && Math.hypot(...pair) <= 100 && Math.hypot(...pair) > 98);
  await page.reload();
  await pad.waitFor({ state: "attached" });
  assert.deepEqual(await coords(), pair);
  await pad.press("Home");
  assert.deepEqual(await coords(), [0, 0]);
  assert.ok(!page.url().includes("origin="));
});

test("Bokeh renders fifteen distinct apertures with short rays", async (t) => {
  const page = await open(t);
  await page.addInitScript(() => {
    const draw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...args) {
      draw.apply(this, args);
      const pixels = new Uint8Array(260 * 260 * 4);
      this.readPixels(270, 170, 260, 260, this.RGBA, this.UNSIGNED_BYTE, pixels);
      window.signature = pixels.reduce((v, n) => Math.imul(v ^ n, 16777619), 1);
    };
  });
  await visit(
    page,
    "shape-bokeh?seed=1752&palette=aurora&count=1&scale=120&starburst=40&burstScale=15&blur=0&grain=0"
  );
  await page.waitForSelector("#control-aperture");
  const frame = page.frames().find((f) => f.url().includes("/shape-bokeh/"));
  const signatures = new Set();
  for (const shape of [
    "oval",
    "triangle",
    "square",
    "diamond",
    "pentagon",
    "hexagon",
    "heptagon",
    "octagon",
    "nonagon",
    "decagon",
    "heart",
    "star",
    "flower",
    "cross",
    "circle",
  ]) {
    const old = await frame.evaluate(() => window.signature);
    await page.selectOption("#control-aperture", shape);
    await frame.waitForFunction((prev) => window.signature !== prev, old);
    signatures.add(await frame.evaluate(() => window.signature));
  }
  assert.equal(signatures.size, 15);
});

test("Bokeh groups ray settings between dividers as aperture controls change", async (t) => {
  const page = await gallery(t, "shape-bokeh?palette=spectrum&starburst=82", {
    viewport: { width: 320, height: 480 },
  });
  for (const shape of ["star", "circle", "hexagon"]) {
    await page.selectOption("#control-aperture", shape);
    assert.deepEqual(
      await page
        .locator("#ranges > hr")
        .evaluateAll((lines) => lines.map((line) => line.nextElementSibling.dataset.key)),
      ["scale", "starburst", "palette"]
    );
    assert.equal(await page.locator(".bounds-head [aria-hidden]").first().textContent(), "\u2013");
    assert.ok(await page.locator("#panel").evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
});
