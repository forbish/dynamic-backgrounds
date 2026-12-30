const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const {
  gallery,
  open,
  visit,
  url,
  prefix,
  renderers,
  download,
  configFrom,
  exportConfig,
} = require("./fixture.cjs");

const presets = {
  "gradient-ribbons": {
    key: "count",
    value: 7,
    uniform: "time",
    query: "entry=-25&waves=1.5&thickness=60-140",
    config: { entry: -25, waves: 1.5, thickness: [60, 140] },
  },
  "canyon-flow": {
    key: "layers",
    value: 24,
    uniform: "seed",
    query: "palette=twilight&erosion=125",
    config: { palette: "twilight", erosion: 125 },
  },
  "shape-bokeh": {
    key: "count",
    value: 20,
    uniform: "lights[0]",
    query: "blur=20-90",
    config: { blur: [20, 90] },
  },
  "shape-field": {
    key: "count",
    value: 8,
    uniform: "placement[0]",
    query: "grain=35&depth=0-125&scale=80&speed=60-150",
    config: { grain: 35, depth: [0, 125], scale: [80, 80], speed: [60, 150] },
  },
  "shape-canvas": {
    key: "overlap",
    value: 100,
    uniform: "washes[0]",
    query: "shapes=circle&tension=1-30",
    config: { tension: [1, 30], shapes: ["trapezium"], curved: true },
  },
  kaleidoscope: {
    key: "folds",
    value: 6,
    uniform: "clock",
    query: "blur=2.5&hue=5-250&saturation=65-125&speed=75&scale=80-160",
    config: { blur: 2.5, hue: [5, 250], saturation: [65, 125], speed: [75, 75], scale: [80, 160] },
  },
};

function readStart(target, uniform) {
  return target.evaluate((key) => {
    const gl = document.querySelector("canvas").getContext("webgl");
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    const value = gl.getUniform(program, gl.getUniformLocation(program, key));
    return typeof value === "number" ? value : Array.from(value);
  }, uniform);
}

for (const name of renderers) {
  const { key, value, uniform, query, config } = presets[name];
  test(name + " README preset exports the documented configuration", async (t) => {
    const doc = await readFile(name + "/README.md", "utf8");
    const galleryUrl = "https://forbish.github.io" + prefix + "#" + name;
    assert.ok(doc.includes("(" + galleryUrl + ")"));
    const preset = doc.match(/\[Try a preset\]\(([^)]+)\)/)[1];
    assert.ok(preset.startsWith(galleryUrl + "?"));
    const page = await gallery(t, new URL(preset).hash.slice(1));
    assert.deepEqual(await exportConfig(page), configFrom(doc));
  });

  test(name + " exports runnable, configured HTML without the harness", async (t) => {
    const page = await gallery(t, name + "?theme=dark&paused=1&" + query);
    const input = page.locator("#control-" + key);
    await input.fill(String(value));
    await page.click("#export");
    assert.ok(!(await page.inputValue("#snippet")).includes('"theme"'));
    await page.check("#lock-theme");
    await page.check("#lock-seed");
    await page.uncheck("#published");
    const snippet = await page.inputValue("#snippet");
    assert.ok(snippet.includes("./" + name + "/" + name + ".js"));
    assert.ok(!snippet.includes("glassmorphism.js"));
    const html = await download(page);
    assert.ok(!html.includes("<script defer src="));
    const standalone = await page.context().newPage();
    const requests = [];
    standalone.on("request", (request) => requests.push(request.url()));
    await standalone.setContent(html);
    await standalone.waitForSelector("canvas");
    const saved = await standalone.locator("[data-config]").evaluate((el) => JSON.parse(el.dataset.config));
    const seed = new URLSearchParams(page.url().split("?")[1]).get("seed");
    assert.match(seed, /^[0-9]+$/);
    assert.deepEqual(saved, { seed: Number(seed), theme: "dark", paused: true, [key]: value, ...config });
    if (name === "kaleidoscope")
      assert.equal(await standalone.locator("canvas").evaluate((c) => c.style.filter), "blur(2.5px)");
    await standalone.waitForFunction(() => {
      const gl = document.querySelector("canvas").getContext("webgl");
      return gl && gl.getParameter(gl.CURRENT_PROGRAM);
    });
    assert.deepEqual(
      await readStart(standalone, uniform),
      await readStart(page.frames().at(-1), uniform),
      name
    );
    assert.deepEqual(requests, []);
    await page.keyboard.press("Escape");
    await page.click("#reset");
    assert.notEqual(await input.inputValue(), String(value));
    await page.getByRole("button", { name: "Reload" }).click();
    await page.setViewportSize({ width: 320, height: 480 });
    assert.ok(await page.locator("#panel").evaluate((el) => el.scrollWidth <= el.clientWidth));
  });
}

test("jsDelivr pins both assets to the release commit and keeps downloads local", async (t) => {
  const page = await open(t);
  const commit = "a".repeat(40);
  const cdn = "https://cdn.jsdelivr.net/gh/forbish/dynamic-backgrounds@" + commit + "/";
  await page.route("https://cdn.jsdelivr.net/**", (route) => route.abort());
  for (const name of renderers) {
    await visit(page, name);
    await page.click("#export");
    const code = await page.inputValue("#snippet");
    const path = name + "/" + name;
    assert.ok(code.includes(cdn + path + ".js"));
    assert.equal(code.includes(cdn + path + ".css"), name !== "kaleidoscope");
    const embed = await page.context().newPage();
    await embed.route("https://cdn.jsdelivr.net/**", async (route) => {
      const source = route.request().url();
      if (!source.startsWith(cdn + path + ".")) return route.abort();
      const response = await page.request.get(url(source.slice(cdn.length)));
      await route.fulfill({ response });
    });
    await embed.goto(url("/embed.html"));
    await embed.setContent("<!doctype html><body>" + code + "</body>");
    await embed.waitForSelector("canvas");
    assert.equal(await embed.locator("canvas").evaluate((c) => getComputedStyle(c).width), "800px");
    await embed.close();
    const html = await download(page);
    assert.ok(!html.includes("cdn.jsdelivr.net"));
    await page.uncheck("#published");
    assert.ok((await page.inputValue("#snippet")).includes("./" + path + ".js"));
    await page.keyboard.press("Escape");
  }
});

test("an unpublished background only offers relative URLs", async (t) => {
  const page = await gallery(t, "shape-field");
  await page.locator("#wallpaper option:checked").evaluate((option) => {
    delete option.dataset.release;
    delete option.dataset.cdn;
  });
  await page.click("#export");
  assert.ok(await page.isHidden("#release-choice"));
  const snippet = await page.inputValue("#snippet");
  assert.ok(snippet.includes("./shape-field/shape-field.js"));
  assert.ok(snippet.includes("./shape-field/shape-field.css"));
});

test("self-hosted embeds follow host themes and downloads use the gallery prefix", async (t) => {
  const page = await open(t);
  const fetched = [];
  page.on("request", (request) => {
    if (request.resourceType() === "fetch") fetched.push(request.url());
  });
  for (const name of renderers) {
    await visit(page, name);
    await page.click("#export");
    await page.uncheck("#published");
    const code = await page.inputValue("#snippet");
    assert.ok(!code.includes("data-config"));
    const base = "./" + name + "/" + name;
    assert.ok(code.includes(base + ".js"));
    assert.equal(code.includes(base + ".css"), name !== "kaleidoscope");
    const embed = await page.context().newPage();
    await embed.goto(url("embed.html"));
    await embed.setContent("<!doctype html><body>" + code + "</body>");
    await embed.waitForSelector("canvas");
    for (const mode of ["dark", "light"]) {
      await embed.evaluate((mode) => (document.documentElement.dataset.theme = mode), mode);
      await embed.waitForSelector("." + name + '[data-theme="' + mode + '"]', { state: "attached" });
    }
    await embed.evaluate(() => {
      delete document.documentElement.dataset.theme;
      document.documentElement.style.colorScheme = "dark";
    });
    await embed.waitForSelector("." + name + '[data-theme="dark"]', { state: "attached" });
    assert.equal(await embed.locator("canvas").evaluate((c) => getComputedStyle(c).width), "800px");
    await embed.close();
    fetched.length = 0;
    assert.ok(!(await download(page)).includes("data-config="));
    const paths = name === "kaleidoscope" ? [".js"] : [".css", ".js"];
    assert.deepEqual(
      fetched.sort(),
      paths.map((ext) => url() + name + "/" + name + ext)
    );
    assert.ok((await page.inputValue("#snippet")).includes("./" + name + "/" + name + ".js"));
    await page.keyboard.press("Escape");
  }
});

test("Save HTML rejects a successful HTML fallback in place of JavaScript", async (t) => {
  const page = await gallery(t, "kaleidoscope?curved=1");
  await page.click("#export");
  assert.ok(!(await page.inputValue("#snippet")).includes('"curved"'));
  await page.route("**/kaleidoscope.js", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" })
  );
  await page.click("#download");
  await page.waitForSelector("#export-status:text('Couldn’t load')");
  assert.ok(await page.isEnabled("#download"));
});

test("closing export cancels a pending download and allows retry", async (t) => {
  const page = await gallery(t, "kaleidoscope");
  await page.click("#export");
  const pending = new Promise((resolve) => page.route("**/kaleidoscope.js", resolve, { times: 1 }));
  await page.click("#download");
  const route = await pending;
  assert.ok(await page.isDisabled("#published"));
  assert.ok(await page.isDisabled("#lock-seed"));
  await page.click("#close");
  await page.waitForSelector("#download:enabled", { state: "attached" });
  await route.abort();
  await page.click("#export");
  assert.ok((await download(page)).includes('class="kaleidoscope"'));
});

test("seed lock is optional and copy link shares the selected gallery settings", async (t) => {
  const page = await open(t);
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => {
      window.copied = text;
    };
  });
  await visit(page, "canyon-flow?theme=dark&seed=0");
  await page.click("#export");
  assert.ok(await page.isChecked("#lock-seed"));
  assert.match(await page.inputValue("#snippet"), /"seed":0/);
  await page.click("#copy-link");
  assert.equal(await page.evaluate(() => window.copied), page.url());
  await page.uncheck("#lock-seed");
  assert.doesNotMatch(await page.inputValue("#snippet"), /"seed"/);
  assert.doesNotMatch(page.url(), /seed=/);
  await page.check("#lock-seed");
  assert.match(page.url(), /seed=0/);
});
