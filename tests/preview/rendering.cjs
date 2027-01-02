const { test } = require("node:test");
const assert = require("node:assert/strict");
const { gallery, open, visit, url, renderers } = require("./fixture.cjs");

test("a single ribbon stays visible through every twist at minimum thickness", async (t) => {
  const page = await gallery(
    t,
    "gradient-ribbons?seed=1&theme=dark&count=1&thickness=5&twist=300&entry=-65&exit=65&waves=0&amplitude=0&palette=custom&low=%23ffffff&high=%23ffffff"
  );
  assert.equal(await page.inputValue("#control-thickness-min"), "25");
  assert.equal(await page.inputValue("#control-twist"), "160");
  assert.equal(await page.inputValue("#control-entry"), "-65");
  assert.equal(await page.inputValue("#control-exit"), "65");
  const frame = page.frames().at(-1);
  await frame.waitForFunction(() => {
    const gl = document.querySelector("canvas").getContext("webgl");
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    return gl.getUniform(program, gl.getUniformLocation(program, "count")) === 1;
  });
  const { narrowest, mirrorError } = await frame.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl");
    const { width, height } = gl.canvas;
    const pixels = new Uint8Array(width * height * 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const columns = new Uint16Array(width);
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 115) columns[(i / 4) % width]++;
    }
    function midpoint(x) {
      let sum = 0;
      for (let y = 0; y < height; y++) {
        if (pixels[(y * width + x) * 4] > 115) sum += y + 0.5;
      }
      return sum / columns[x];
    }
    return {
      narrowest: Math.min(...columns),
      mirrorError: Math.abs(midpoint(0) + midpoint(width - 1) - height),
    };
  });
  assert.ok(narrowest >= 3, "a twist collapsed to " + narrowest + " pixels");
  assert.ok(mirrorError <= 2, "ribbon endpoints missed by " + mirrorError + " pixels");
});

test("missing optional WebGL buffers keep drawing with the direct paths", async (t) => {
  const page = await open(t, { reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const gl = WebGLRenderingContext.prototype;
    gl.checkFramebufferStatus = function () {
      return this.FRAMEBUFFER_UNSUPPORTED;
    };
    const draw = gl.drawArrays;
    window.draws = 0;
    gl.drawArrays = function (...args) {
      draw.apply(this, args);
      if (!this.getParameter(this.FRAMEBUFFER_BINDING)) window.draws++;
    };
  });
  for (const name of ["canyon-flow", "shape-canvas", "shape-bokeh"]) {
    await page.goto(url(name + "/index.html"));
    await page.waitForFunction(() => window.draws >= 4);
    const error = await page.evaluate(() => document.querySelector("canvas").getContext("webgl").getError());
    assert.equal(error, 0, name);
  }
});

test("standalone wallpapers follow media-driven CSS themes without an attribute change", async (t) => {
  const page = await open(t);
  for (const name of renderers) {
    await page.goto(url("/embed.html"));
    await page.emulateMedia({ colorScheme: "light" });
    await page.setContent(`<style>
      html { color-scheme: light }
      @media (prefers-color-scheme: dark) { html { color-scheme: dark } }
    </style><div class="${name}"></div>`);
    await page.addScriptTag({ url: url("background.js") });
    await page.addScriptTag({ url: url() + name + "/" + name + ".js" });
    for (const colorScheme of ["light", "dark", "light"]) {
      await page.emulateMedia({ colorScheme });
      await page.waitForSelector(`.${name}[data-theme="${colorScheme}"]`, { state: "attached" });
    }
  }
});

test("Kaleidoscope leaves pages without its host alone", async (t) => {
  const page = await open(t);
  await page.goto(url() + "shape-field/index.html");
  await page.addScriptTag({ url: url() + "kaleidoscope/kaleidoscope.js" });
  assert.equal(await page.locator("canvas").count(), 1);
  assert.equal(await page.locator(".shape-field canvas").count(), 1);
});

test("Kaleidoscope interpolates bounded scale and hue with a fixed fold count", async (t) => {
  const page = await gallery(t, "kaleidoscope?scale=50-180&hue=30-270&folds=7", {
    reducedMotion: "no-preference",
  });
  await page.waitForSelector("#control-hue-max");
  assert.equal(await page.getAttribute("#control-hue-min", "aria-valuetext"), "30°");
  assert.equal(await page.getAttribute("#control-hue-max", "aria-valuetext"), "270°");
  await page
    .frames()
    .at(-1)
    .waitForFunction(() => {
      const gl = document.querySelector("canvas").getContext("webgl");
      const program = gl.getParameter(gl.CURRENT_PROGRAM);
      const [scale, folds, , hue] = gl.getUniform(program, gl.getUniformLocation(program, "pattern"));
      if (folds !== 7 || scale < 0.5 || scale > 1.8 || hue < 30 / 360 || hue > 0.75) return false;
      window.firstPattern ??= [scale, hue];
      return scale !== window.firstPattern[0] || hue !== window.firstPattern[1];
    });
});

test("Shape Field keeps its layout on theme changes and replaces it on Reload", async (t) => {
  const page = await gallery(t, "shape-field", { reducedMotion: "no-preference" });
  await page.click("#pause");
  assert.equal(await page.getAttribute("#pause", "aria-pressed"), "true");
  const active = page.frames().at(-1);
  await active.waitForSelector("canvas");
  const layout = () =>
    active.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl");
      const program = gl.getParameter(gl.CURRENT_PROGRAM);
      return [0, 3, 4].map((i) =>
        Array.from(gl.getUniform(program, gl.getUniformLocation(program, "motion[" + i + "]")))
      );
    });
  const before = await layout();
  await page.click("#theme");
  await active.waitForSelector('[data-theme="dark"]');
  assert.deepEqual(await layout(), before);
  await page.click("#shuffle");
  await active.waitForFunction((radius) => {
    const gl = document.querySelector("canvas").getContext("webgl");
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    return gl.getUniform(program, gl.getUniformLocation(program, "motion[0]"))[3] !== radius;
  }, before[0][3]);
  const after = await layout();
  assert.notEqual(after[2][3], before[2][3]);
  assert.notDeepEqual(after[1].slice(0, 2), before[1].slice(0, 2));
  assert.equal(page.frames().at(-1), active);
  assert.match(page.url(), /paused=1/);
});

async function trackFrames(page) {
  await page.addInitScript(() => {
    const draw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...args) {
      draw.apply(this, args);
      if (this.getParameter(this.FRAMEBUFFER_BINDING)) return;
      const pixels = new Uint8Array(this.drawingBufferWidth * this.drawingBufferHeight * 4);
      this.readPixels(
        0,
        0,
        this.drawingBufferWidth,
        this.drawingBufferHeight,
        this.RGBA,
        this.UNSIGNED_BYTE,
        pixels
      );
      window.frameHash = pixels.reduce((hash, byte) => Math.imul(hash ^ byte, 16777619), 2166136261);
    };
  });
}

test("Viridian restores the same reduced-motion frame after a swirl edit", async (t) => {
  const page = await open(t);
  await trackFrames(page);
  await visit(page, "viridian?seed=15&theme=dark");
  const frame = page.frames().at(-1);
  await frame.waitForFunction(() => Number.isInteger(window.frameHash));
  const start = await frame.evaluate(() => window.frameHash);
  await page.fill("#control-twist", "0");
  await frame.waitForFunction((hash) => window.frameHash !== hash, start);
  await page.fill("#control-twist", "100");
  await frame.waitForFunction((hash) => window.frameHash === hash, start);
});

for (const name of ["shape-field", "shape-canvas"]) {
  test(name + " keeps the seeded starting scene after count edits", async (t) => {
    const page = await open(t);
    await trackFrames(page);
    await visit(page, name + "?paused=1&seed=123");
    const frame = page.frames().at(-1);
    const count = await page.inputValue("#control-count");
    await frame.waitForFunction(() => Number.isInteger(window.frameHash));
    const start = await frame.evaluate(() => window.frameHash);
    await page.fill("#control-count", "1");
    await frame.waitForFunction((hash) => window.frameHash !== hash, start);
    const single = await frame.evaluate(() => window.frameHash);
    await page.fill("#control-count", count);
    await frame.waitForFunction((hash) => window.frameHash !== hash, single);
    assert.equal(await frame.evaluate(() => window.frameHash), start);
  });
}

test("paused sheets restore the same relief after a zero-depth edit", async (t) => {
  const page = await open(t);
  await trackFrames(page);
  for (const name of ["shape-field", "shape-canvas"]) {
    await visit(page, name + "?paused=1&seed=123&depth=0-150");
    const frame = page.frames().at(-1);
    await frame.waitForFunction(() => Number.isInteger(window.frameHash));
    const raised = await frame.evaluate(() => window.frameHash);
    await page.fill("#control-depth-max", "0");
    await frame.waitForFunction((hash) => window.frameHash !== hash, raised);
    await page.fill("#control-depth-max", "150");
    await frame.waitForFunction((hash) => window.frameHash === hash, raised);
  }
});

test("seeded Canvas fallback produces repeatable quadrilaterals and multi-spoke tips", async (t) => {
  const page = await open(t);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await visit(page, "shape-canvas?seed=73&shapes=quadrilateral&count=24");
  const frame = page.frameLocator("iframe");
  const faces = frame.locator(".imprint.trapezium");
  const polygons = async () => {
    await faces.nth(23).waitFor({ state: "attached" });
    return faces.evaluateAll((nodes) => nodes.map((el) => el.style.getPropertyValue("--polygon")));
  };
  const first = await polygons();
  assert.ok(new Set(first).size > 10);
  await page.reload();
  assert.deepEqual(await polygons(), first);
  await visit(page, "shape-canvas?seed=73&shapes=vertex&count=24");
  await frame.locator(".imprint.vertex").nth(23).waitFor({ state: "attached" });
  const counts = await frame
    .locator(".imprint.vertex")
    .evaluateAll((nodes) => nodes.map((el) => el.children.length));
  assert.deepEqual([...new Set(counts)].sort(), [3, 4, 5]);
});

test("static WebGL settings stop drawing and visible changes resume motion", async (t) => {
  const page = await open(t, { reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    if (window === parent) return;
    const pending = new Set();
    window.requestAnimationFrame = (fn) => {
      pending.add(fn);
      return fn;
    };
    window.cancelAnimationFrame = (fn) => pending.delete(fn);
    window.animating = () => pending.size > 0;
  });
  for (const name of renderers) {
    await visit(page, name + "?contrast=0");
    const frame = page.frames().at(-1);
    const motion = (expected) =>
      frame.waitForFunction((active) => window.animating() === active, expected, { polling: 25 });
    await motion(false);
    await page.fill("#control-contrast", "100");
    await motion(true);
    if (name === "shape-bokeh") {
      await page.fill("#control-glow", "0");
      await motion(false);
      await page.fill("#control-scale-min", "0");
      await page.fill("#control-scale-max", "0");
      await page.fill("#control-glow", "100");
      await motion(false);
      await page.fill("#control-starburst", "50");
      await motion(true);
    }
  }
});

test("CSS fallbacks follow the system and respect a pinned theme before scripts load", async (t) => {
  const page = await open(t);
  for (const name of renderers.filter((name) => name !== "kaleidoscope")) {
    await page.goto(url("/embed.html"));
    await page.setContent(`<div class="${name}"></div>`);
    await page.addStyleTag({ url: url(`${name}/${name}.css`) });
    const host = page.locator("." + name);
    const background = () => host.evaluate((el) => getComputedStyle(el).background);
    await page.emulateMedia({ colorScheme: "light" });
    const light = await background();
    await page.emulateMedia({ colorScheme: "dark" });
    const dark = await background();
    assert.notEqual(dark, light, name);
    await host.evaluate((el) => (el.dataset.theme = "light"));
    assert.equal(await background(), light, name);
    await host.evaluate((el) => (el.dataset.theme = "dark"));
    await page.emulateMedia({ colorScheme: "light" });
    assert.equal(await background(), dark, name);
  }
});

test("host theme precedence and explicit embed locks survive live changes", async (t) => {
  const page = await open(t);
  for (const name of renderers) {
    await page.goto(url("/embed.html"));
    await page.setContent(
      `<html class="light"><body data-bs-theme="dark"><div class="${name}"></div></body></html>`
    );
    await page.addScriptTag({ url: url("background.js") });
    await page.addScriptTag({ url: url(`${name}/${name}.js`) });
    const theme = (mode) => page.waitForSelector(`.${name}[data-theme="${mode}"]`, { state: "attached" });
    await theme("dark");
    await page.evaluate(() => delete document.body.dataset.bsTheme);
    await theme("light");
    await page.evaluate(() => (document.documentElement.className = "dark"));
    await theme("dark");
    await page.goto(url("/embed.html"));
    await page.setContent(`<div class="${name}" data-config='{"theme":"light"}'></div>`);
    await page.addScriptTag({ url: url("background.js") });
    await page.addScriptTag({ url: url(`${name}/${name}.js`) });
    await page.evaluate(() => (document.body.dataset.theme = "dark"));
    await page.emulateMedia({ colorScheme: "dark" });
    await theme("light");
  }
});

test("gallery and renderer follow the system until the theme button overrides it", async (t) => {
  const page = await gallery(t, "shape-field");
  const frame = page.frames().at(-1);
  async function expectTheme(mode) {
    await page.waitForFunction(
      (value) => getComputedStyle(document.documentElement).colorScheme === value,
      mode
    );
    await frame.waitForSelector('.shape-field[data-theme="' + mode + '"]', { state: "attached" });
  }
  await expectTheme("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTheme("dark");
  await page.click("#theme");
  await expectTheme("light");
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTheme("light");
});
