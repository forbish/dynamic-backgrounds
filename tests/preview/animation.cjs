const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { open, url, renderers } = require("./fixture.cjs");

async function withClock(t) {
  const page = await open(t, { reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    let now = 0,
      next,
      frames = 0,
      passes = 0,
      screen = true;
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => {
      if (next) throw new Error("Duplicate animation loop");
      return (next = fn);
    };
    window.cancelAnimationFrame = (fn) => {
      if (fn === next) next = null;
    };
    // Count screen draws separately from offscreen passes without running thousands of shaders.
    const gl = WebGLRenderingContext.prototype;
    const bind = gl.bindFramebuffer;
    gl.bindFramebuffer = function (target, buffer) {
      screen = !buffer;
      bind.call(this, target, buffer);
    };
    gl.drawArrays = () => {
      if (screen) frames++;
      else passes++;
    };
    window.tick = (count, ms) => {
      frames = window.solves = 0;
      for (let i = 0; i < count; i++) {
        passes = 0;
        const callback = next;
        next = null;
        callback((now += ms));
        if (passes > 1) window.solves++;
      }
      return frames;
    };
    window.elapse = (ms) => {
      now += ms;
    };
    window.ready = () => !!next;
    window.offscreen = () => passes;
  });
  return page;
}

async function load(page, name) {
  await page.goto(url() + name + "/index.html");
  await page.waitForFunction(() => window.ready(), null, { polling: 25 });
}

test("standalone renderers throttle to 30 and 24 fps and recover one step at a time", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const rates = await page.evaluate(() => {
      const measure = () => tick(120, 1000 / 120);
      const values = [measure()];
      tick(1, 700); // One long task should not change the cap.
      values.push(measure());
      tick(90, 1000 / 30);
      values.push(measure());
      tick(150, 40);
      values.push(measure());
      tick(350, 20); // A few good seconds are not enough to promote.
      values.push(measure());
      tick(350, 20);
      values.push(measure());
      tick(900, 1000 / 60);
      values.push(tick(144, 1000 / 144));
      return values;
    });
    assert.deepEqual(rates, [60, 60, 30, 24, 24, 30, 60], name);
  }
});

test("sustained overload reduces resolution in bounds before gradual recovery", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const widths = await page.evaluate(() => {
      function width(n, ms) {
        tick(n, ms);
        return document.querySelector("canvas").width;
      }
      return [
        width(1, 100),
        width(19, 100),
        width(60, 100),
        width(240, 50),
        width(600, 20),
        width(600, 20),
        width(180, 1000 / 30),
      ];
    });
    assert.deepEqual(widths, [800, 680, 560, 560, 680, 800, 800], name);
  }
});

test("Bokeh keeps the cheaper lighting pass when a narrow display loses resolution", async (t) => {
  const page = await withClock(t);
  await page.setViewportSize({ width: 400, height: 700 });
  await load(page, "shape-bokeh");
  const levels = await page.evaluate(() => {
    function measure(count) {
      tick(count, 100);
      return [document.querySelector("canvas").width, window.offscreen()];
    }
    return [measure(1), measure(19), measure(20)];
  });
  assert.deepEqual(levels, [
    [400, 1],
    [340, 1],
    [280, 1],
  ]);
});

test("Shape Canvas solves less often at each lower cap while drawing every frame", async (t) => {
  const page = await withClock(t);
  await load(page, "shape-canvas");
  const rates = await page.evaluate(() => {
    const measure = () => [tick(120, 1000 / 120), window.solves];
    const normal = measure();
    tick(120, 1000 / 30);
    const medium = measure();
    tick(150, 40);
    return [normal, medium, measure()];
  });
  assert.deepEqual(rates, [
    [60, 20],
    [30, 15],
    [24, 12],
  ]);
});

test("hidden tabs and reduced motion stop standalone loops and resume without catching up", async (t) => {
  const page = await withClock(t);
  for (const name of renderers) {
    await load(page, name);
    const hidden = await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      const stopped = !window.ready();
      window.elapse(60000);
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
      return [stopped, tick(1, 0), tick(120, 1000 / 120)];
    });
    assert.deepEqual(hidden, [true, 0, 60], name);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => !window.ready(), null, { polling: 25 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForFunction(() => window.ready(), null, { polling: 25 });
    assert.equal(await page.evaluate(() => tick(120, 1000 / 120)), 60, name);
  }
});

test("the experimental cap requires sustained refresh and leaves heavy Bokeh at 60", async (t) => {
  const page = await withClock(t);
  const trial = pathToFileURL(resolve("120hz.html")).href;
  async function run(query) {
    await page.goto(trial + "?" + query);
    await page.waitForFunction(() => window.ready(), null, { polling: 25 });
  }
  for (const name of [...renderers, "gradient-ribbons"]) {
    await run("wall=" + name);
    const counts = await page.evaluate(() => {
      const second = () => tick(120, 1000 / 120);
      const warm = second();
      tick(180, 1000 / 120);
      const fast = second(),
        solvesAt120 = window.solves;
      tick(3, 1000 / 60);
      const backoff = second();
      tick(1200, 1000 / 120);
      const recovered = tick(144, 1000 / 144);
      return { warm, fast, solvesAt120, backoff, recovered };
    });
    assert.deepEqual([counts.warm, counts.fast, counts.backoff, counts.recovered], [60, 120, 60, 120], name);
    if (name === "shape-canvas") assert.equal(counts.solvesAt120, 20);
  }
  for (const query of ["hz=60", "wall=shape-bokeh&heavy=1"]) {
    await run(query);
    assert.deepEqual(
      await page.evaluate(() => {
        tick(480, 1000 / 120);
        return [tick(120, 1000 / 120), document.getElementById("cap").textContent];
      }),
      [60, "60"],
      query
    );
  }
});

test("the trial reports a 60 Hz clock honestly and keeps readings across quality changes", async (t) => {
  const page = await withClock(t);
  await page.goto(pathToFileURL(resolve("120hz.html")).href);
  await page.waitForFunction(() => window.ready(), null, { polling: 25 });
  const result = await page.evaluate(() => {
    const stats = () => ["browser", "draws", "cap"].map((id) => document.getElementById(id).textContent);
    tick(240, 1000 / 60);
    const normal = stats();
    tick(60, 100);
    const slow = stats();
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    return [normal, slow, stats(), window.ready()];
  });
  assert.deepEqual(result, [["60", "60", "60"], ["10", "10", "24"], ["–", "–", "–"], false]);
});
