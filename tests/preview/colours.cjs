const { test } = require("node:test");
const assert = require("node:assert/strict");
const { gallery, open, visit, renderers, exportConfig } = require("./fixture.cjs");

for (const name of renderers)
  test(name + " backgrounds follow theme and export independently of the palette", async (t) => {
    const page = await gallery(t, name + "?theme=light&paused=1");
    await page.getByRole("button", { name: "Pick Light background" }).click();
    await page.fill("#colour-code", "ff0000");
    await page.click("#colour-done");
    await page.fill("#control-backgroundDark", "#0000ff");
    const frame = page.frames().at(-1);
    for (const channel of [0, 2]) {
      if (channel === 2) await page.click("#theme");
      await frame.waitForFunction((index) => {
        const gl = document.querySelector("canvas").getContext("webgl");
        const program = gl.getParameter(gl.CURRENT_PROGRAM);
        return gl.getUniform(program, gl.getUniformLocation(program, "backdrop"))[index] === 1;
      }, channel);
    }
    assert.deepEqual(await exportConfig(page), {
      paused: true,
      backgroundLight: "#ff0000",
      backgroundDark: "#0000ff",
    });
  });

test("Canyon Flow custom elevations round-trip and stay out of preset exports", async (t) => {
  const page = await gallery(t, "canyon-flow?palette=twilight");
  const palette = page.locator("#control-palette");
  await palette.selectOption("custom");
  await page.getByLabel("Valleys hex").fill("07324a");
  await page.getByLabel("Peaks hex").fill("#ff8050");
  await page.locator(".swatch button").first().click();
  await page.fill("#control-contrast", "150");
  await page.click("#colour-done");
  await page.reload();
  await palette.waitFor({ state: "attached" });
  assert.equal(await page.inputValue("#control-low"), "#07324a");
  assert.equal(await page.inputValue("#control-high"), "#ff8050");
  assert.deepEqual(await exportConfig(page), {
    palette: "custom",
    low: "#07324a",
    high: "#ff8050",
    contrast: 150,
  });
  await palette.selectOption("aurora");
  assert.ok(await page.locator("#control-low").isHidden());
  assert.deepEqual(await exportConfig(page), { palette: "aurora", contrast: 150 });
});

test("Bokeh seeds Custom from the latest preset until a swatch is edited", async (t) => {
  const page = await gallery(t, "shape-bokeh");
  const palette = page.locator("#control-palette");
  assert.equal(await palette.inputValue(), "original");
  const original = palette.locator('option[value="original"]');
  assert.equal(await original.getAttribute("class"), "palette-stop");
  assert.equal(
    await original.evaluate((o) => o.style.getPropertyValue("--ramp")),
    "linear-gradient(120deg,rgb(89,123,173),rgb(255,172,117))"
  );
  await palette.selectOption("custom");
  assert.equal(await page.inputValue("#control-low"), "#597bad");
  await palette.selectOption("aurora");
  await palette.selectOption("custom");
  assert.equal(await page.inputValue("#control-low"), "#1c0a4a");
  assert.equal(await page.inputValue("#control-high"), "#cfff8a");
  assert.match(await palette.locator('option[value="custom"]').getAttribute("style"), /#1c0a4a,#cfff8a/);
  await page.getByLabel("Colour A hex").fill("#123456");
  await palette.selectOption("original");
  await palette.selectOption("custom");
  assert.equal(await page.inputValue("#control-low"), "#123456");
  assert.equal(await page.inputValue("#control-high"), "#cfff8a");
});

test("each wallpaper exports custom colours and contrast and resets to its original palette", async (t) => {
  const page = await open(t);
  for (const name of renderers) {
    await visit(page, name);
    await page.selectOption("#control-palette", "custom");
    await page.fill("#control-low", "#0044cc");
    await page.fill("#control-high", "ffc010");
    assert.match(
      await page.locator('#control-palette option[value="custom"]').getAttribute("style"),
      /#0044cc,#ffc010/,
      name
    );
    await page.locator(".swatch button").first().click();
    await page.fill("#control-contrast", "165");
    await page.click("#colour-done");
    assert.deepEqual(
      await exportConfig(page),
      { palette: "custom", low: "#0044cc", high: "#ffc010", contrast: 165 },
      name
    );
    await page.click("#reset");
    assert.ok(await page.locator("#control-low").isHidden(), name);
    if (name === "shape-bokeh") {
      assert.equal(await page.inputValue("#control-low"), "#597bad");
      assert.equal(await page.inputValue("#control-high"), "#ffac75");
    }
    assert.equal(await page.inputValue("#control-contrast"), "100");
    assert.ok(await page.locator("#control-colour").isHidden());
  }
});

test("glass colour picker previews, cancels and saves hex colours", async (t) => {
  const page = await gallery(t, "shape-bokeh?palette=custom&low=%23ff0000", {
    viewport: { width: 320, height: 480 },
  });
  const pick = page.getByRole("button", { name: "Pick Colour A" });
  await pick.click();
  await page.fill("#pick-hue", "120");
  assert.equal(await page.inputValue("#control-low"), "#00ff00");
  await page.keyboard.press("Escape");
  assert.equal(await page.inputValue("#control-low"), "#ff0000");
  await pick.click();
  await page.fill("#pick-hue", "240");
  await page.click("#colour-done");
  assert.equal(await page.inputValue("#control-low"), "#0000ff");
  assert.match(page.url(), /low=%230000ff/);
});

test("picker hex is exact and cancelling restores palette-wide contrast", async (t) => {
  const page = await gallery(t, "shape-bokeh?palette=custom&contrast=135");
  const pick = page.getByRole("button", { name: "Pick Colour A" });
  await pick.click();
  await page.fill("#colour-code", "12AbCd");
  await page.fill("#control-contrast", "180");
  await page.click("#colour-cancel");
  assert.equal(await page.inputValue("#control-low"), "#597bad");
  await pick.click();
  assert.equal(await page.inputValue("#control-contrast"), "135");
  await page.fill("#colour-code", "#12abcd");
  await page.press("#colour-code", "Enter");
  assert.equal(await page.inputValue("#control-low"), "#12abcd");
  assert.match(page.url(), /low=%2312abcd/);
});

test("all renderers share palette options and export the selected preset", async (t) => {
  const page = await open(t);
  const presets = [
    "original",
    "paper",
    "spectrum",
    "estuary",
    "canyon",
    "twilight",
    "alpine",
    "aurora",
    "magma",
    "lagoon",
    "rose",
    "custom",
  ];
  for (const name of renderers) {
    await visit(page, name);
    await page.waitForSelector("#control-palette");
    assert.deepEqual(
      await page.locator("#control-palette option").evaluateAll((opts) => opts.map((o) => o.value)),
      presets
    );
    assert.deepEqual(
      await page
        .locator("#control-palette option.palette-stop")
        .evaluateAll((opts) =>
          opts
            .filter((o) => o.style.getPropertyValue("--ramp").startsWith("linear-gradient("))
            .map((o) => o.value)
        ),
      presets,
      name
    );
    await page.selectOption("#control-palette", "aurora");
    await page.click("#export");
    assert.match(await page.inputValue("#snippet"), /"palette":"aurora"/);
    await page.keyboard.press("Escape");
  }
});

test("version, themed previews and edited presets follow the selected renderer", async (t) => {
  const page = await gallery(t, "shape-canvas?theme=light");
  const swatch = page.locator('#control-palette option[value="original"]');
  const light = await swatch.getAttribute("style");
  await page.click("#theme");
  assert.notEqual(await swatch.getAttribute("style"), light);
  await page.selectOption("#control-palette", "custom");
  assert.equal(await page.inputValue("#control-low"), "#171f2b");
  await page.fill("#control-high", "#ABCDEF");
  await page.selectOption("#control-palette", "rose");
  await page.selectOption("#wallpaper", "shape-bokeh");
  await page.waitForSelector("#control-aperture");
  assert.match(await page.textContent("#version"), /Shape Bokeh · v1.0.0/);
  assert.match(await page.getAttribute("#version", "href"), /tree\/main\/shape-bokeh$/);
  await page.selectOption("#wallpaper", "shape-canvas");
  await page.waitForSelector("#control-tension-min");
  assert.equal(await page.inputValue("#control-palette"), "rose");
  await page.selectOption("#control-palette", "custom");
  assert.equal(await page.inputValue("#control-high"), "#abcdef");
});
