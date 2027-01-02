(() => {
  const $ = (selector) => document.querySelector(selector);
  const frame = $("iframe");
  const picker = $("#wallpaper");
  const panel = $("#panel");
  const panelRows = $("#ranges");
  const settings = $("#settings");
  const pause = $("#pause");
  const theme = $("#theme");
  const blur = backgroundBlur();
  const curved = $("#curved");
  const exportButton = $("#export");
  const dialog = $("#export-dialog");
  const system = matchMedia("(prefers-color-scheme: dark)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const icons = {
    line: "M5 19 19 5",
    corner: "M4 17 10 5 20 15",
    vertex: "M3 15 13 10 19 19M13 10 15 3",
    trapezium: "M3 19 7 5h9l5 14Z",
  };
  const curvedIcons = {
    line: "M4 19C16 19 8 5 20 5",
    corner: "M3 17Q8 1 13 9T21 18",
    vertex: "M3 16Q6 9 13 11Q21 12 19 20M13 11Q11 5 16 3",
    trapezium: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  };
  const drafts = new Map();
  const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
  let sceneSeed, pinned, returning;
  let controls, params, values, manualTheme, pending;

  // The iframe owns its animation. Only previews offering controls need
  // to answer the handshake. File URLs have an opaque origin.
  function send(action, data = {}) {
    frame.contentWindow.postMessage({ type: "wallpaper:" + action, ...data }, "*");
  }

  // Bookmarks and embeds inherit the same defaults from the active renderer.
  function inactive(range) {
    return (
      !!range.when && Object.entries(range.when).some(([owner, options]) => !options.includes(values[owner]))
    );
  }

  function overrides() {
    const config = {};
    if (!controls) return config;
    for (const [key, range] of controls.fields) {
      const value = values[key];
      const changed = Array.isArray(value)
        ? value.some((end, i) => end !== range.value[i])
        : value !== range.value;
      if (changed && !inactive(range)) config[key] = value;
    }
    if (values.shapes.length !== controls.shapes.length) config.shapes = values.shapes;
    if (values.curved !== controls.curved) config.curved = values.curved;
    if (values.paused) config.paused = true;
    return config;
  }

  function rememberDraft(query) {
    const hidden = {},
      fixed = {};
    for (const [key, range] of controls.fields) {
      if (inactive(range) && !range.legacy) hidden[key] = values[key];
    }
    // A fixed value travels in links. Keep its two original handles in this tab only.
    for (const [key, { pair }] of fixedRanges) {
      hidden[key] = pair;
      fixed[key] = values[key][0];
    }
    drafts.set(picker.value, { query: query.toString(), hidden, fixed, swatchesEdited, sceneSeed });
  }

  function queryValue(key, value) {
    if (key === "shapes" || controls.ranges[key]?.type === "point") return value.join(",");
    if (Array.isArray(value)) return value[0] === value[1] ? value[0] : value.join("-");
    return typeof value === "boolean" ? Number(value) : value;
  }

  // Holding an arrow key can exhaust WebKit's history budget before the key is released.
  let repeating = false;
  $("#tuning").addEventListener(
    "keydown",
    (event) => {
      if (event.repeat) repeating = true;
    },
    true
  );
  function finishRepeat() {
    if (!repeating) return;
    repeating = false;
    save();
  }
  $("#tuning").addEventListener("keyup", finishRepeat);
  $("#tuning").addEventListener("focusout", finishRepeat);
  window.addEventListener("blur", finishRepeat);

  function saveAppearance(query) {
    if (manualTheme) query.set("theme", manualTheme);
    else query.delete("theme");
    blur.write(query);
  }

  function save(changed = overrides()) {
    if (colours.open || repeating) return;
    // A quick theme change can arrive before the iframe sends its controls.
    const query = new URLSearchParams(controls ? undefined : params);
    if (pinned) query.set("seed", sceneSeed);
    saveAppearance(query);
    for (const [key, value] of Object.entries(changed)) query.set(key, queryValue(key, value));
    if (controls) rememberDraft(query);
    params = query;
    const hash = "#" + picker.value + (query.size ? "?" + query : "");
    if (hash !== location.hash) history.replaceState(null, "", hash);
  }

  function update(changed = overrides()) {
    cancelAnimationFrame(pending);
    pending = undefined;
    const theme = currentTheme();
    if (controls) {
      for (const row of document.querySelectorAll("[data-key]")) {
        row.classList.toggle("changed", Object.hasOwn(changed, row.dataset.key));
      }
      send("configure", { values: { ...values, theme } });
    } else send("theme", { theme });
    sampleRanges();
  }

  // A fast drag can emit several inputs before the next paint.
  function previewDrag() {
    pending ??= requestAnimationFrame(() => update());
  }

  function apply() {
    const changed = overrides();
    update(changed);
    save(changed);
  }

  function currentTheme() {
    return manualTheme || (system.matches ? "dark" : "light");
  }

  function setTheme() {
    const scheme = currentTheme();
    document.documentElement.dataset.theme = scheme;
    if (controls?.ranges.palette?.darkPreview) {
      paintRamp(
        $('#control-palette option[value="original"]'),
        paletteRamp(controls.ranges.palette, "original")
      );
    }
    theme.title = scheme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    theme.setAttribute("aria-label", theme.title);
    update();
  }

  // Only the open gallery asks for live values. Sampling never advances a renderer.
  let sampleTimer;
  const indicators = new Map();
  function visibleIndicator(layer) {
    return !layer.hidden && !layer.closest("[hidden], dialog:not([open])");
  }

  function sampleRanges() {
    clearTimeout(sampleTimer);
    if (!controls || fixedRanges.size || panel.hidden || document.hidden || dialog.open) return;
    if (![...indicators.values()].some(visibleIndicator)) return;
    send("sample");
    if (
      !values.paused &&
      !reduced.matches &&
      controls.motion !== false &&
      (values.contrast !== 0 || controls.hidden?.includes("contrast"))
    ) {
      sampleTimer = setTimeout(sampleRanges, 200);
    }
  }

  function showSamples(samples) {
    for (const [key, layer] of indicators) {
      if (!visibleIndicator(layer)) continue;
      const [lo, hi] = values[key];
      const sample = samples[key];
      layer.liveValue = Number.isFinite(sample) ? sample : undefined;
      let count = 0;
      for (const value of Array.isArray(sample) ? sample : [sample]) {
        if (!Number.isFinite(value)) continue;
        const fraction = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
        const position = Math.round(fraction * 10000) / 100 + "%";
        const mark = layer.children[count++] || layer.appendChild(document.createElement("i"));
        if (mark.style.left !== position) mark.style.left = position;
      }
      while (layer.childElementCount > count) layer.lastChild.remove();
    }
  }

  function setPanel(open) {
    panel.hidden = !open;
    settings.setAttribute("aria-expanded", String(open));
    sampleRanges();
  }

  function showPlayback() {
    // A paused bookmark can still be unpaused for export under reduced motion.
    const hidden = !controls || (!values.paused && (controls.motion === false || reduced.matches));
    if (hidden && document.activeElement === pause) picker.focus();
    pause.hidden = hidden;
    pause.setAttribute("aria-pressed", String(values.paused));
    pause.querySelector("span").textContent = values.paused ? "Resume" : "Pause";
    pause.setAttribute("aria-label", values.paused ? "Resume motion" : "Pause motion");
  }

  function bounds(key, range) {
    const row = document.createElement("div");
    row.className = "bounds";
    const { min, max, step, label, unit = "" } = range;
    // Old links have one fixed value. Two equal endpoints keep it fixed.
    const raw = params.get(key);
    const pair = /^\d+(-\d+)?$/.test(raw) ? raw.split("-").map(Number) : range.value;
    const ends = [pair[0], pair.at(-1)].sort((a, b) => a - b);
    row.innerHTML = `
      <div class="bounds-head">
        <span></span>
        <label><input type="number"></label>
        <span aria-hidden="true">–</span>
        <label><input type="number"></label>
      </div>
      <div class="track"><input type="range"><input type="range"></div>`;
    row.querySelector("span").textContent = label;
    const track = row.querySelector(".track");
    const fields = row.querySelectorAll('input[type="number"]');
    const thumbs = [...track.children];
    const layer = document.createElement("span");
    layer.className = "samples";
    layer.setAttribute("aria-hidden", "true");
    track.append(layer);
    indicators.set(key, layer);

    function sync() {
      values[key] = thumbs.map((thumb) => thumb.valueAsNumber);
      layer.hidden = values[key][0] === values[key][1];
      thumbs.forEach((thumb, i) => {
        fields[i].value = thumb.value;
        thumb.setAttribute("aria-valuetext", thumb.value + unit);
        const fraction = (thumb.valueAsNumber - min) / (max - min);
        track.style.setProperty(i ? "--end" : "--start", fraction);
      });
    }

    thumbs.forEach((thumb, i) => {
      const field = fields[i];
      field.parentElement.append(unit);
      const name = label + (i ? " maximum" : " minimum");
      thumb.id = "control-" + key + (i ? "-max" : "-min");
      for (const input of [thumb, field]) {
        Object.assign(input, { min, max, step, value: ends[i] });
        input.setAttribute("aria-label", name);
      }
      field.title = name + " (" + min + "–" + max + unit + ")";
      field.onfocus = () => field.select();
      field.onkeydown = (event) => {
        if (event.key === "Enter") field.blur();
      };
      field.onchange = () => {
        if (Number.isFinite(field.valueAsNumber)) thumb.value = field.value;
        if (thumbs[0].valueAsNumber > thumbs[1].valueAsNumber) thumbs[1 - i].value = thumb.value;
        sync();
        apply();
      };
      thumb.oninput = () => {
        if (thumbs[0].valueAsNumber > thumbs[1].valueAsNumber) thumb.value = thumbs[1 - i].value;
        sync();
        previewDrag();
      };
      thumb.onchange = () => save();
    });
    sync();
    track.title = "Double-click to reset";
    track.ondblclick = () => {
      thumbs.forEach((thumb, i) => {
        thumb.value = range.value[i];
      });
      sync();
      apply();
    };

    bindTrack(track, thumbs, range);
    return row;
  }

  function bindTrack(track, thumbs, { min, max }) {
    // Keep both handles reachable when their values coincide. A press on
    // the bare track moves the nearer end, and dragging can continue.
    track.onpointerdown = (event) => {
      if (event.target !== track || event.button !== 0) return;
      const { left, width } = track.getBoundingClientRect();
      const span = width - 32;
      const middle = (thumbs[0].valueAsNumber + thumbs[1].valueAsNumber) / 2;
      const i = event.clientX - left < 16 + (span * (middle - min)) / (max - min) ? 0 : 1;
      const thumb = thumbs[i];
      thumb.focus();
      track.setPointerCapture(event.pointerId);
      track.onpointermove = (e) => {
        const t = (e.clientX - left - 8 - 16 * i) / span;
        thumb.value = min + (max - min) * t;
        thumb.oninput();
      };
      track.onlostpointercapture = () => {
        track.onpointermove = null;
        save();
      };
      track.onpointermove(event);
    };
  }

  let swatchesEdited = false;
  function updateCustomPreview() {
    const option = $('#control-palette option[value="custom"]');
    if (option)
      option.style.setProperty("--ramp", "linear-gradient(120deg," + values.low + "," + values.high + ")");
  }

  function seedSwatches(ramp) {
    for (const key of ["low", "high"]) {
      const input = $("#control-" + key);
      const rgb = ramp && (key === "low" ? ramp.slice(0, 3) : ramp.slice(-3));
      const hex = rgb
        ? "#" +
          rgb
            .map((n) =>
              Math.round(255 * n)
                .toString(16)
                .padStart(2, "0")
            )
            .join("")
        : controls.ranges[key].value;
      input.value = values[key] = hex;
      input.previousElementSibling.style.backgroundColor = hex;
    }
    updateCustomPreview();
  }

  function paletteRamp(range, value) {
    if (value === "original" && range.darkPreview && currentTheme() === "dark") {
      return range.darkPreview;
    }
    return range.ramps?.[value];
  }

  function paintRamp(option, ramp) {
    const stops = [];
    for (let i = 0; i < ramp.length; i += 3) {
      const rgb = ramp.slice(i, i + 3).map((n) => Math.round(255 * n));
      stops.push("rgb(" + rgb.join(",") + ")");
    }
    option.style.setProperty("--ramp", "linear-gradient(120deg," + stops.join(",") + ")");
  }

  function choice(key, range) {
    const row = document.createElement("div");
    row.className = "choice";
    const label = document.createElement("label");
    label.textContent = range.label;
    const box = document.createElement("div");
    box.className = "picker";
    const select = document.createElement("select");
    select.className = "glass-select glass-select--popup";
    select.id = label.htmlFor = "control-" + key;
    for (const [value, text] of Object.entries(range.options)) {
      const option = new Option(text, value);
      const ramp = paletteRamp(range, value);
      if (ramp) paintRamp(option, ramp);
      if (ramp || (key === "palette" && value === "custom")) option.className = "palette-stop";
      select.add(option);
    }
    const raw = params.get(key);
    select.value = values[key] = Object.hasOwn(range.options, raw) ? raw : range.value;
    select.onchange = () => {
      if (key === "palette" && select.value === "custom" && !swatchesEdited) {
        seedSwatches(paletteRamp(range, values[key]));
      }
      values[key] = select.value;
      layoutControls();
      apply();
    };
    box.append(select);
    row.append(label, box);
    return row;
  }

  const colours = $("#colour-dialog");
  const channels = [...colours.querySelectorAll(":scope > input[type=range]")];

  function setChannels(original) {
    const [r, g, b] = original
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255);
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    const delta = max - min,
      light = (max + min) / 2;
    const hue = !delta
      ? 0
      : max === r
        ? (g - b) / delta
        : max === g
          ? (b - r) / delta + 2
          : (r - g) / delta + 4;
    const saturation = delta ? delta / (1 - Math.abs(2 * light - 1)) : 0;
    [(60 * hue + 360) % 360, saturation * 100, light * 100].forEach((v, i) => {
      channels[i].value = Math.round(v);
    });
  }

  function pickColour(key, change) {
    const code = $("#colour-code");
    function paint(hex) {
      $("#colour-chip").style.backgroundColor = hex;
      code.value = hex;
      channels.forEach((input, i) => {
        input.previousElementSibling.querySelector("output").value = input.value + (i ? "%" : "°");
      });
      colours.style.setProperty("--h", channels[0].value);
      colours.style.setProperty("--s", channels[1].value + "%");
    }
    code.onfocus = () => code.select();
    code.oninput = () => {
      if (!code.validity.valid) return;
      const hex = "#" + code.value.slice(-6).toLowerCase();
      setChannels(hex);
      paint(hex);
      change(hex);
    };
    code.onkeydown = (event) => {
      if (event.key === "Enter") $("#colour-done").click();
    };
    for (const channel of channels)
      channel.oninput = () => {
        const [h, s, l] = channels.map((input) => input.valueAsNumber);
        const midpoint = l / 100,
          amplitude = (s / 100) * Math.min(midpoint, 1 - midpoint);
        const hex =
          "#" +
          [0, 8, 4]
            .map((offset) => {
              const k = (offset + h / 30) % 12;
              const value = midpoint - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
              return Math.round(value * 255)
                .toString(16)
                .padStart(2, "0");
            })
            .join("");
        paint(hex);
        change(hex);
      };
    $("#colour-title").textContent = controls.ranges[key].label;
    setChannels(values[key]);
    paint(values[key]);
    function cancel() {
      colours.close();
      buildPanel();
      $(`[data-key="${key}"] button`).focus();
    }
    colours.oncancel = cancel;
    $("#colour-cancel").onclick = cancel;
    $("#colour-done").onclick = () => {
      if (!code.reportValidity()) return;
      colours.close();
      apply();
    };
    colours.showModal();
    sampleRanges();
  }

  function swatch(key, range) {
    const row = document.createElement("div");
    row.className = "swatch";
    const label = document.createElement("label");
    label.textContent = range.label;
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Pick " + range.label);
    button.setAttribute("aria-haspopup", "dialog");
    const hex = document.createElement("input");
    hex.id = label.htmlFor = "control-" + key;
    hex.type = "text";
    hex.maxLength = 7;
    hex.setAttribute("aria-label", range.label + " hex");
    hex.spellcheck = false;
    const raw = params.get(key);
    hex.value = values[key] = /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : range.value;
    button.style.backgroundColor = hex.value;
    function change(value) {
      if (key === "low" || key === "high") swatchesEdited = true;
      values[key] = value;
      button.style.backgroundColor = value;
      updateCustomPreview();
      previewDrag();
    }
    button.onclick = () =>
      pickColour(key, (value) => {
        hex.value = value;
        change(value);
      });
    hex.oninput = () => {
      if (/^#?[0-9a-f]{6}$/i.test(hex.value)) change("#" + hex.value.slice(-6).toLowerCase());
    };
    hex.onchange = () => {
      hex.value = values[key];
      save();
    };
    hex.onkeydown = (event) => {
      if (event.key === "Enter") hex.blur();
    };
    row.append(label, button, hex);
    return row;
  }

  function point(key, range) {
    const row = document.createElement("div");
    row.className = "point";
    row.innerHTML = `
      <div><strong></strong>
        <div class="axes"><label>X<input type="number"></label><label>Y<input type="number"></label></div>
        <button type="button" class="glass-btn glass-btn--auto glass-btn--sm glass-card--glow">Centre</button>
      </div>
      <button type="button" class="pad"><span></span></button>`;
    row.querySelector("strong").textContent = range.label;
    const pad = row.querySelector(".pad");
    pad.id = "control-" + key;
    pad.setAttribute("aria-label", range.label + " (arrow keys to move, Home to centre)");
    const fields = [...row.querySelectorAll("input")];
    function set(x, y) {
      const scale = Math.max(1, Math.hypot(x, y) / 100);
      const pair = [x, y].map((n) => Math.round(n / scale));
      // Keep rounded coordinates inside the disc, including diagonal drags.
      if (Math.hypot(...pair) > 100) {
        const i = Math.abs(pair[0]) > Math.abs(pair[1]) ? 0 : 1;
        pair[i] -= Math.sign(pair[i]);
      }
      values[key] = pair;
      fields.forEach((field, i) => {
        field.value = pair[i];
      });
      pad.style.setProperty("--x", pair[0] + "%");
      pad.style.setProperty("--y", -pair[1] + "%");
    }
    const raw = params.get(key);
    const pair = /^-?\d{1,3},-?\d{1,3}$/.test(raw)
      ? raw.split(",").map(Number)
      : Object.hasOwn(range.aliases, raw)
        ? range.aliases[raw]
        : range.value;
    set(...pair);
    fields.forEach((field) => {
      field.min = -100;
      field.max = 100;
      field.onchange = () => {
        set(...fields.map((f) => f.valueAsNumber || 0));
        apply();
      };
      field.onkeydown = (e) => {
        if (e.key === "Enter") field.blur();
      };
    });
    function centre() {
      set(0, 0);
      apply();
    }
    row.querySelector("button").onclick = centre;
    pad.onkeydown = (e) => {
      if (e.key === "Home" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        return centre();
      }
      const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!delta) return;
      e.preventDefault();
      set(...values[key].map((v, i) => v + delta[i] * (e.shiftKey ? 10 : 1)));
      apply();
    };
    pad.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      const { left, top, width } = pad.getBoundingClientRect();
      const radius = width / 2;
      pad.setPointerCapture(e.pointerId);
      pad.onpointermove = (move) => {
        if (move.pointerId !== e.pointerId) return;
        const x = move.clientX - left - radius,
          y = top + radius - move.clientY;
        if (Math.hypot(x, y) < 3) set(0, 0);
        else set((100 * x) / radius, (100 * y) / radius);
        previewDrag();
      };
      pad.onlostpointercapture = () => {
        pad.onpointermove = null;
        save();
      };
      pad.onpointermove(e);
    };
    return row;
  }

  function layoutControls() {
    const sections = picker.selectedOptions[0].dataset.sections?.split(" ") ?? [];
    panelRows.querySelectorAll("hr").forEach((line) => line.remove());
    const sharedRows = $("#palette-controls");
    const rows = [...panelRows.children, ...sharedRows.children];
    const byKey = new Map(rows.map((row) => [row.dataset.key, row]));
    let next = panelRows.firstElementChild;
    let unpaired,
      divide = false;
    function finishPair() {
      unpaired?.classList.add("full");
      unpaired = undefined;
    }
    const order = [
      "speed",
      "drift",
      "motion",
      "scale",
      "thickness",
      "count",
      "waves",
      "amplitude",
      "twist",
      "entry",
      "exit",
      "bevel",
      "shadow",
      "sheen",
      "wide",
      "folds",
      "layers",
      "aperture",
      "points",
      "radius",
      "tension",
      "depth",
      "feather",
      "overlap",
      "erosion",
      "lines",
      "relief",
      "starburst",
      "burstScale",
      "origin",
      "palette",
      "low",
      "high",
      "colour",
      "contrast",
      "hue",
      "saturation",
      "brightness",
      "glow",
      "blur",
      "grain",
    ];
    const keys = [...new Set([...order, ...byKey.keys()])].filter((key) => byKey.has(key));
    keys.forEach((key) => {
      const range = controls.ranges[key];
      const row = byKey.get(key);
      const shared =
        values.palette === "custom" && ["contrast", "hue", "saturation", "brightness"].includes(key);
      if (shared) {
        if (row === next) next = row.nextElementSibling;
        if (row.parentElement !== sharedRows) sharedRows.append(row);
      } else if (row === next) next = row.nextElementSibling;
      else panelRows.insertBefore(row, next);
      row.hidden = controls.hidden?.includes(key) || inactive(range) || (range.legacy && !params.has(key));
      row.classList.remove("full");
      if (sections.includes(key)) divide = true;
      if (row.hidden || shared) return;
      if (divide) {
        finishPair();
        if (row.previousElementSibling) row.before(document.createElement("hr"));
        divide = false;
      }
      if (key === "drift" && indicators.size) {
        finishPair();
        row.classList.add("full");
      } else if (
        range.options ||
        range.type === "color" ||
        range.type === "point" ||
        row.classList.contains("bounds")
      )
        finishPair();
      else unpaired = unpaired ? undefined : row;
    });
    finishPair();
  }

  // Keep the original handles in memory while a fixed slider takes their place.
  const fixedRanges = new Map();
  function syncDriftMode(restored = {}) {
    const fixed = values.drift === 0;
    if (fixed === fixedRanges.size > 0 || !indicators.size) return;
    for (const [key, layer] of indicators) {
      const row = layer.closest(".bounds");
      if (fixed) {
        const [lo, hi] = values[key];
        const value = restored[key] ?? Math.max(lo, Math.min(hi, layer.liveValue ?? (lo + hi) / 2));
        const single = slider(key, controls.ranges[key], value);
        single.dataset.key = key;
        fixedRanges.set(key, { single, pair: [lo, hi] });
        row.replaceWith(single);
      } else {
        const { single, pair } = fixedRanges.get(key);
        values[key] = pair;
        single.replaceWith(row);
      }
    }
    if (!fixed) fixedRanges.clear();
    return true;
  }

  function sliderValue(input, header, unit = "") {
    const field = document.createElement("input");
    field.className = "glass-input";
    field.type = "number";
    field.setAttribute("aria-label", header.textContent + " value" + (unit ? " in " + unit : ""));
    for (const key of ["min", "max", "step"]) field[key] = input[key];
    header.append(field, unit);
    field.onchange = () => {
      if (!field.value) {
        field.value = input.value;
        return;
      }
      input.value = field.value;
      input.oninput();
      input.onchange();
    };
    return () => {
      field.value = input.value;
      input.setAttribute("aria-valuetext", input.value + unit);
    };
  }

  function slider(key, range, fixed) {
    if (Array.isArray(range.value) && fixed === undefined) return bounds(key, range);
    const row = document.createElement("div");
    const label = document.createElement("label");
    const header = document.createElement("div");
    header.className = "slider-head";
    const input = document.createElement("input");
    input.type = "range";
    input.className = "glass-range";
    input.setAttribute("aria-label", range.label);
    input.id = label.htmlFor = "control-" + key;
    input.min = range.min;
    input.max = range.max;
    input.step = range.step;
    const raw = params.get(key);
    input.value = fixed ?? (/^-?\d+(?:\.\d+)?$/.test(raw) ? raw : range.value);
    label.textContent = range.label;
    header.append(label);
    const sync = sliderValue(input, header, range.unit);
    row.append(header, input);

    function read() {
      const value = input.valueAsNumber;
      values[key] = fixed === undefined ? value : [value, value];
      sync();
    }
    read();
    input.oninput = () => {
      read();
      if (key === "drift" && syncDriftMode()) layoutControls();
      previewDrag();
    };
    input.title = "Double-click to reset";
    input.ondblclick = () => {
      const defaults = range.value;
      input.value = Array.isArray(defaults) ? (defaults[0] + defaults[1]) / 2 : defaults;
      input.oninput();
      apply();
    };
    input.onchange = () => save();
    return row;
  }

  function shape(name) {
    const button = document.createElement("button");
    button.type = "button";
    const label = name === "trapezium" ? (values.curved ? "Rounded" : "Quadrilateral") : name;
    if (name === "trapezium")
      button.dataset.description = values.curved
        ? "Circles, ellipses and rounded rectangles"
        : "Squares, rectangles, parallelograms, rhombuses and trapeziums";
    button.textContent = label[0].toUpperCase() + label.slice(1);
    if (icons[name]) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", values.curved ? curvedIcons[name] : icons[name]);
      svg.append(path);
      button.prepend(svg);
    }
    button.onclick = () => {
      const enabled = !values.shapes.includes(name);
      if (!enabled && values.shapes.length === 1) return;
      values.shapes = enabled ? [...values.shapes, name] : values.shapes.filter((s) => s !== name);
      syncShapes();
      apply();
    };
    return button;
  }

  function syncShapes() {
    $("#shapes")
      .querySelectorAll("button")
      .forEach((button, i) => {
        const active = values.shapes.includes(controls.shapes[i]);
        const last = active && values.shapes.length === 1;
        button.setAttribute("aria-pressed", String(active));
        button.setAttribute("aria-disabled", String(last));
        button.title = last
          ? "Select another shape before turning this one off"
          : (button.dataset.description ?? "");
      });
  }

  function buildPanel() {
    const draft = drafts.get(picker.value);
    swatchesEdited = draft?.swatchesEdited ?? (params.has("low") || params.has("high"));
    for (const [key, value] of Object.entries(draft?.hidden ?? {})) {
      params.set(key, queryValue(key, value));
    }
    const chosen = params.get("shapes")?.split(",") ?? controls.shapes;
    const selected = controls.shapes.filter((name) => chosen.includes(name));
    values = {
      shapes: selected.length ? selected : controls.shapes,
      curved:
        typeof controls.curved === "boolean" && params.has("curved")
          ? params.get("curved") === "1"
          : controls.curved,
      paused: params.get("paused") === "1",
    };
    fixedRanges.clear();
    indicators.clear();
    $("#palette-controls").replaceChildren();
    const colours = $("#background-colours");
    colours.replaceChildren();
    panelRows.replaceChildren();
    for (const [key, range] of controls.fields) {
      const make = range.options
        ? choice
        : range.type === "color"
          ? swatch
          : range.type === "point"
            ? point
            : slider;
      const row = make(key, range);
      row.dataset.key = key;
      if (range.background) {
        row.hidden = controls.hidden?.includes(key) ?? false;
        colours.append(row);
      } else panelRows.append(row);
    }
    updateCustomPreview();
    syncDriftMode(draft?.fixed);
    layoutControls();
    curved.parentElement.hidden = typeof controls.curved !== "boolean";
    curved.checked = Boolean(values.curved);
    $("#shapes").replaceChildren(...controls.shapes.map(shape));
    syncShapes();
    $("fieldset").hidden = !controls.shapes.length;
    $("#shuffle").hidden = controls.shuffle === false;
    exportButton.disabled = false;
    $("#tuning").hidden = $("#reset").hidden = false;
    showPlayback();
    apply();
  }

  // The outer hash owns history. Loading or shuffling the iframe must
  // not add a second Back step with a mismatched title and controls.
  function loadFrame() {
    const url = new URL(picker.value + "/index.html?preview", document.baseURI);
    url.searchParams.set("seed", sceneSeed);
    for (const key of ["shapes", "count", "wide"]) {
      if (params.has(key)) url.searchParams.set(key, params.get(key));
    }
    frame.contentWindow.location.replace(url.href);
  }

  function readBookmark() {
    let [name, query] = location.hash.slice(1).split("?");
    const params = new URLSearchParams(query);
    // Earlier bookmarks used separate pages and shape names for curves.
    if (name === "paper-contours" || name === "paper-facets") {
      params.set("curved", name === "paper-contours" ? "1" : "0");
      name = "shape-canvas";
    }
    // Kaleidoscope used a 0–3px canvas filter. Bokeh's blur means light softness.
    if (name === "kaleidoscope" && params.has("blur")) {
      const radius = Math.min(3, Number(params.get("blur")));
      if (radius > 0 && !params.has("frost")) {
        params.set("frost", "1");
        params.set("blurRadius", String(radius));
      }
      params.delete("blur");
    }
    if (name === "shape-bokeh" && !params.has("palette")) {
      if (params.has("low") || params.has("high")) params.set("palette", "custom");
      else if (params.has("colour")) params.set("palette", "paper");
    }
    if (name === "shape-canvas" && params.has("shapes")) {
      const aliases = { arc: "line", bend: "line", cove: "corner", fork: "vertex", circle: "trapezium" };
      const names = params
        .get("shapes")
        .split(",")
        .map((n) => (n === "quadrilateral" ? "trapezium" : n));
      if (!params.has("curved") && names.every((key) => Object.hasOwn(aliases, key))) {
        params.set("curved", "1");
      }
      params.set("shapes", names.map((key) => aliases[key] ?? key).join(","));
    }
    const option = [...picker.options].find((o) => o.value === name) ?? picker.options[0];
    return { option, params };
  }

  function showVersion(option) {
    const version = $("#version");
    const release = option.dataset.release;
    const local =
      location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    version.textContent = option.text + " · " + (release || "Development") + (local ? " · Local" : "");
    version.href = "https://github.com/forbish/dynamic-backgrounds/tree/main/" + picker.value;
  }

  function load() {
    repeating = false;
    const bookmark = readBookmark();
    params = bookmark.params;
    picker.value = bookmark.option.value;
    showVersion(bookmark.option);
    pinned = /^\d+$/.test(params.get("seed")) && Number(params.get("seed")) <= 0xffffffff;
    if (returning !== picker.value) drafts.delete(picker.value);
    returning = null;
    sceneSeed = pinned ? Number(params.get("seed")) : (drafts.get(picker.value)?.sceneSeed ?? newSeed());
    document.title = picker.selectedOptions[0].text + " · Wallpaper preview";
    dialog.close();
    colours.close();
    exportButton.disabled = true;
    $("#shuffle").hidden = false;
    controls = null;
    values = {};
    $("#tuning").hidden = $("#reset").hidden = pause.hidden = true;
    manualTheme = ["dark", "light"].includes(params.get("theme")) ? params.get("theme") : null;
    blur.read(params);
    setTheme();
    loadFrame();
  }

  frame.onload = () => {
    update();
    send("inspect");
  };
  window.addEventListener("message", (event) => {
    if (event.source !== frame.contentWindow) return;
    if (event.data?.type === "wallpaper:samples" && controls && !fixedRanges.size) {
      showSamples(event.data.samples);
      return;
    }
    if (event.data?.type !== "wallpaper:controls") return;
    controls = { shapes: [], ...event.data, fields: Object.entries(event.data.ranges) };
    buildPanel();
  });

  function backgroundBlur() {
    const enabled = $("#blur");
    const radius = Object.assign($("#blur-radius"), DynamicBackgrounds.blur);
    const sync = sliderValue(radius, $("#blur-options .slider-head"), "px");
    function render() {
      $("#blur-options").hidden = !enabled.checked;
      sync();
      frame.style.setProperty("--wallpaper-blur", radius.value + "px");
      frame.toggleAttribute("data-wallpaper-blur", enabled.checked);
    }
    enabled.onchange = () => {
      render();
      save();
    };
    radius.oninput = render;
    radius.onchange = () => save();
    radius.title = "Double-click to reset";
    radius.ondblclick = () => {
      radius.value = radius.defaultValue;
      render();
      save();
    };
    return {
      read(query) {
        enabled.checked = query.get("frost") === "1";
        const raw = query.get("blurRadius");
        radius.value = /^\d+(?:\.\d+)?$/.test(raw) ? raw : radius.defaultValue;
        render();
      },
      write(query) {
        if (enabled.checked) query.set("frost", "1");
        else query.delete("frost");
        if (radius.value !== radius.defaultValue) query.set("blurRadius", radius.value);
        else query.delete("blurRadius");
      },
      attributes() {
        if (!enabled.checked) return "";
        const style =
          radius.value === radius.defaultValue ? "" : ` style="--wallpaper-blur: ${radius.value}px"`;
        return " data-wallpaper-blur" + style;
      },
    };
  }
  theme.onclick = () => {
    manualTheme = currentTheme() === "light" ? "dark" : "light";
    setTheme();
    save();
  };
  settings.onclick = () => setPanel(panel.hidden);
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".toolbar, #panel, dialog")) setPanel(false);
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      !panel.hidden &&
      !document.querySelector("dialog[open]") &&
      !(CSS.supports("selector(:open)") && panel.querySelector("select:open"))
    ) {
      setPanel(false);
      settings.focus();
    }
  });
  picker.onchange = () => {
    returning = picker.value;
    const query = new URLSearchParams(drafts.get(picker.value)?.query);
    saveAppearance(query);
    location.hash = picker.value + (query.size ? "?" + query : "");
  };
  curved.onchange = () => {
    values.curved = curved.checked;
    $("#shapes").replaceChildren(...controls.shapes.map(shape));
    syncShapes();
    apply();
  };
  pause.onclick = () => {
    values.paused = !values.paused;
    showPlayback();
    apply();
  };
  $("#reset").onclick = () => {
    params = new URLSearchParams();
    blur.read(params);
    pinned = false;
    drafts.delete(picker.value);
    buildPanel();
  };
  $("#shuffle").onclick = () => {
    sceneSeed = newSeed();
    save();
    loadFrame();
  };
  // Export the renderer's settings only. The dialog and the preview bridge
  // are never needed by the host page.
  const snippet = $("#snippet");
  const status = $("#export-status");
  const published = $("#published");
  const lockTheme = $("#lock-theme");
  const download = $("#download");
  const localFile = location.protocol === "file:";
  let exported;

  const lockSeed = $("#lock-seed");
  lockSeed.onchange = () => {
    pinned = lockSeed.checked;
    save();
    showEmbed();
  };

  function showEmbed() {
    const { name, release, css, script } = exported;
    const mode = exported.mode;
    $("#lock-theme + span").textContent = "Always use " + mode + " mode";
    const config = overrides();
    if (pinned) config.seed = sceneSeed;
    if (lockTheme.checked) config.theme = mode;
    const json = JSON.stringify(config)
      .replaceAll("&", "&amp;")
      .replaceAll("'", "&#39;")
      .replaceAll("<", "&lt;");
    const attribute = Object.keys(config).length ? ` data-config='${json}'` : "";
    const effect = blur.attributes();
    const styles = [css, effect && "blur.css"].filter(Boolean);
    const host = `<div class="${name}" aria-hidden="true"${attribute}${effect}></div>`;
    exported.host = host;
    exported.styles = styles;
    exported.assets = (path) =>
      [
        ...styles.map((file) => '<link rel="stylesheet" href="' + path(file) + '">'),
        host,
        '<script defer src="' + path("background.js") + '"></script>',
        '<script defer src="' + path(script) + '"></script>',
      ].join("\n");
    const base = published.checked && release ? exported.cdn : "./";
    snippet.value = exported.assets((path) => base + path);
    const setup =
      release && published.checked
        ? "Paste into the body. The renderer is pinned to " + release + "."
        : `Copy background.js and the ${name} folder${effect ? " and blur.css" : ""} beside your page, then paste into the body.`;
    $("#export-help").textContent =
      setup +
      (lockTheme.checked ? "" : " Follows the app theme, then the system.") +
      (effect ? " Toggle data-wallpaper-blur on the wallpaper to switch blur on or off." : "");
    status.textContent = localFile
      ? "Saved HTML links to the local files. Keep this folder in place."
      : "Saved HTML includes the renderer and works offline.";
  }

  lockTheme.onchange = published.onchange = showEmbed;

  exportButton.onclick = () => {
    const option = picker.selectedOptions[0];
    const name = option.value;
    const base = name + "/" + name;
    const css = option.hasAttribute("data-script-only") ? null : base + ".css";
    const script = base + ".js";
    // The Pages packager advertises a release only for byte-identical assets.
    const release = !localFile && option.dataset.cdn ? option.dataset.release : null;
    exported = {
      name,
      title: option.text,
      css,
      script,
      release,
      cdn: option.dataset.cdn,
      mode: currentTheme(),
    };
    lockSeed.checked = pinned;
    lockTheme.checked = false;
    $("#release-choice").hidden = !release;
    published.checked = !!release;
    $("#release-choice span").textContent = release ? "Use jsDelivr · " + release : "";
    $("#export-title").textContent = "Export " + option.text;
    showEmbed();
    dialog.showModal();
  };

  $("#close").onclick = () => dialog.close();
  $("#copy-link").onclick = async () => {
    const link = location.href;
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = "Gallery link copied.";
    } catch {
      if (!dialog.open) return;
      const field = document.createElement("input");
      field.readOnly = true;
      field.value = link;
      field.setAttribute("aria-label", "Gallery link");
      status.replaceChildren(field);
      field.select();
    }
  };
  $("#copy").onclick = async () => {
    const code = snippet.value;
    try {
      await navigator.clipboard.writeText(code);
      if (code === snippet.value) status.textContent = "Embed code copied.";
    } catch {
      if (!dialog.open || code !== snippet.value) return;
      snippet.focus();
      snippet.select();
      status.textContent = "Code selected. Use your browser’s Copy command.";
    }
  };
  async function readAsset(path, signal) {
    const response = await fetch(path, { signal, cache: "no-cache" });
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    const valid = path.endsWith(".css")
      ? type === "text/css"
      : ["text/javascript", "application/javascript"].includes(type);
    if (!response.ok || !valid) throw new Error(path);
    const source = await response.text();
    if (!source.trim()) throw new Error(path);
    return source;
  }

  async function standaloneBody({ host, styles, script, assets }, signal) {
    if (localFile) return assets((path) => new URL(path, document.baseURI).href);
    const [base, code, ...sheets] = await Promise.all(
      ["background.js", script, ...styles].map((file) => readAsset(file, signal))
    );
    const style = sheets.join("\n");
    return (
      (style ? "<style>\n" + style + "</style>\n" : "") +
      host +
      "\n<script>\n" +
      base +
      "\n" +
      code +
      "</script>"
    );
  }

  download.onclick = async () => {
    const { name, title } = exported;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    dialog.addEventListener("close", cancel);
    download.disabled = published.disabled = lockTheme.disabled = lockSeed.disabled = true;
    try {
      const body = await standaloneBody(exported, controller.signal);
      if (!dialog.open || controller.signal.aborted) return;
      const html =
        '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<meta name="color-scheme" content="light dark">\n<title>' +
        title +
        '</title>\n</head>\n<body style="margin:0">\n' +
        body +
        "\n</body>\n</html>\n";
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      link.download = name + ".html";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      if (!controller.signal.aborted)
        status.textContent = "Couldn’t load the renderer. Copy the embed code or try again.";
    } finally {
      dialog.removeEventListener("close", cancel);
      controller.abort();
      download.disabled = published.disabled = lockTheme.disabled = lockSeed.disabled = false;
    }
  };

  system.addEventListener("change", () => {
    if (!manualTheme) setTheme();
  });
  document.addEventListener("visibilitychange", sampleRanges);
  dialog.addEventListener("close", sampleRanges);
  reduced.addEventListener("change", sampleRanges);
  reduced.addEventListener("change", showPlayback);
  function extendWallpaper() {
    const viewport = window.visualViewport;
    if (
      self !== top ||
      !/iPhone/.test(navigator.userAgent) ||
      navigator.standalone ||
      !matchMedia("(display-mode: browser)").matches ||
      !CSS.supports("height", "100lvh") ||
      !viewport ||
      getComputedStyle(panel).position !== "fixed" ||
      getComputedStyle(panel).overflowY !== "auto"
    )
      return;

    const root = document.documentElement;
    $('meta[name="viewport"]').content += ", viewport-fit=cover";
    root.classList.add("iphone-gallery");
    let pending;
    let leaving = false;

    function position(field) {
      if (leaving || viewport.scale !== 1) return;
      root.style.setProperty("--gallery-height", innerHeight + "px");
      // Leave enough scroll range for the last field when only the visual viewport shrinks.
      const inset = innerHeight - viewport.height - viewport.offsetTop;
      panel.style.setProperty("--keyboard-inset", inset + "px");
      if (scrollY !== 96) window.scrollTo(0, 96);
      if (field !== document.activeElement || !panel.contains(field)) return;
      const bounds = panel.getBoundingClientRect();
      const rect = (field.closest(".bounds-head label") || field).getBoundingClientRect();
      const top = Math.max(bounds.top, viewport.offsetTop) + 6;
      const bottom = Math.min(bounds.bottom, viewport.offsetTop + viewport.height) - 6;
      if (rect.top < top) panel.scrollTop += rect.top - top;
      else if (rect.bottom > bottom) panel.scrollTop += rect.bottom - bottom;
    }

    function align() {
      cancelAnimationFrame(pending);
      if (leaving || viewport.scale !== 1) return;
      position();
      const field = document.activeElement;
      // Safari can reset the document offset after the resize event.
      pending = requestAnimationFrame(() => {
        pending = requestAnimationFrame(() => position(field));
      });
    }

    window.addEventListener("pagehide", () => {
      leaving = true;
    });
    window.addEventListener("pageshow", () => {
      leaving = false;
      align();
    });
    window.addEventListener("resize", align);
    viewport.addEventListener("resize", align);
    panel.addEventListener("focusin", align);
    align();
  }

  window.addEventListener("load", extendWallpaper, { once: true });
  window.addEventListener("hashchange", load);
  load();
})();
