(() => {
  "use strict";

  /* ---------------- color math ---------------- */

  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  function normalizeHex(hex) {
    if (!hex) return null;
    hex = hex.trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(hex)) hex = hex.split("").map(c => c + c).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
    return "#" + hex.toLowerCase();
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex({ r, g, b }) {
    const c = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
    return "#" + c(r) + c(g) + c(b);
  }

  function rgbToHsl({ r, g, b }) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = s = 0; }
    else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        default: h = (r - g) / d + 4;
      }
      h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  function hslToRgb({ h, s, l }) {
    h = ((h % 360) + 360) % 360; h /= 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    let r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return { r: r * 255, g: g * 255, b: b * 255 };
  }

  const hexToHsl = hex => rgbToHsl(hexToRgb(hex));
  const hslToHex = hsl => rgbToHex(hslToRgb(hsl));

  function luminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const [rs, gs, bs] = [r, g, b].map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  function contrastRatio(hexA, hexB) {
    const l1 = luminance(hexA), l2 = luminance(hexB);
    const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1];
    return (a + 0.05) / (b + 0.05);
  }

  function hueDist(h1, h2) {
    const d = Math.abs(h1 - h2) % 360;
    return d > 180 ? 360 - d : d;
  }

  function circularMeanHue(colors) {
    let sinSum = 0, cosSum = 0, weightSum = 0;
    colors.forEach(c => {
      const { h, s } = hexToHsl(c.hex);
      const w = Math.max(s, 6);
      sinSum += Math.sin(h * Math.PI / 180) * w;
      cosSum += Math.cos(h * Math.PI / 180) * w;
      weightSum += w;
    });
    if (weightSum === 0) return 0;
    let a = Math.atan2(sinSum / weightSum, cosSum / weightSum) * 180 / Math.PI;
    if (a < 0) a += 360;
    return a;
  }

  function weightOf(hex) {
    const { s, l } = hexToHsl(hex);
    return s * (1 - Math.abs(l - 50) / 50);
  }

  /* ---------------- state ---------------- */

  const EXAMPLE_PALETTE = ["#ff2fb0", "#fffb00", "#3b1f6b", "#e8e8f2"];

  let palette = []; // { id, hex, role: null|'hero'|'accent'|'neutral' }
  let idCounter = 1;
  let suggestionSeed = 0;
  let previewMode = "light";

  function addColor(hex, role = null) {
    const norm = normalizeHex(hex);
    if (!norm) return false;
    palette.push({ id: idCounter++, hex: norm, role });
    return true;
  }

  function loadExample() {
    palette = [];
    EXAMPLE_PALETTE.forEach(h => addColor(h));
    renderAll();
  }

  /* ---------------- suggestions ---------------- */

  function generateSuggestions() {
    if (palette.length === 0) return { lightNeutral: null, darkNeutral: null, harmonies: [] };
    const anchor = [...palette].sort((a, b) => hexToHsl(b.hex).s - hexToHsl(a.hex).s)[0];
    const baseHue = hexToHsl(anchor.hex).h;
    const meanHue = circularMeanHue(palette);
    const jitter = (base, amt) => base + (Math.sin(suggestionSeed * 12.9898 + base) * amt);

    const lightNeutral = hslToHex({ h: meanHue, s: clamp(8 + (suggestionSeed % 5), 4, 14), l: 95 });
    const darkNeutral = hslToHex({ h: meanHue, s: clamp(16 + (suggestionSeed % 6), 8, 24), l: 13 });

    const harmonies = [
      { label: "Complementary", hex: hslToHex({ h: jitter(baseHue + 180, 8), s: 55, l: 50 }) },
      { label: "Analogous", hex: hslToHex({ h: jitter(baseHue + 30, 8), s: 55, l: 55 }) },
      { label: "Triadic", hex: hslToHex({ h: jitter(baseHue + 120, 8), s: 48, l: 52 }) },
    ];
    return { lightNeutral, darkNeutral, harmonies };
  }

  /* ---------------- harmony scan (per-color flags) ---------------- */

  function scanHarmony() {
    const flags = [];
    palette.forEach(c => {
      const { h, s, l } = hexToHsl(c.hex);
      if (l < 12) {
        flags.push({ id: c.id, type: "dark", message: "Very dark — hard to use as anything but text or a rare accent." });
      } else if (s > 88 && l > 25 && l < 75) {
        flags.push({ id: c.id, type: "vibrant", message: "Extremely saturated — it will overpower the rest of the palette." });
      }
      if (s > 55 && palette.length >= 3) {
        const others = palette.filter(o => o.id !== c.id);
        const minDist = Math.min(...others.map(o => hueDist(h, hexToHsl(o.hex).h)));
        if (minDist > 95) {
          flags.push({ id: c.id, type: "clash", message: "Its hue doesn't relate to any other color — feels random next to the rest." });
        }
      }
    });
    return flags;
  }

  function applyFix(id, type) {
    const c = palette.find(p => p.id === id);
    if (!c) return;
    let { h, s, l } = hexToHsl(c.hex);
    if (type === "dark") {
      l = 26;
    } else if (type === "vibrant") {
      s = Math.max(35, s - 32);
      if (l < 42) l += 8; else if (l > 58) l -= 8;
    } else if (type === "clash") {
      const others = palette.filter(p => p.id !== id);
      const anchor = [...others].sort((a, b) => hexToHsl(b.hex).s - hexToHsl(a.hex).s)[0];
      if (anchor) h = (hexToHsl(anchor.hex).h + 30) % 360;
    }
    c.hex = hslToHex({ h, s, l });
    renderAll();
    showToast("Fixed! One click, better color.");
  }

  /* ---------------- palette health (global checks) ---------------- */

  function healthChecks() {
    if (palette.length < 2) {
      return null;
    }
    const checks = [];

    // Too bright
    const brightCount = palette.filter(c => {
      const { s, l } = hexToHsl(c.hex);
      return l >= 85 || s >= 88;
    }).length;
    const tooBright = brightCount / palette.length >= 0.5;
    checks.push({
      key: "bright",
      title: "Balance",
      pass: !tooBright,
      passMsg: "Your palette has a healthy mix of intensities.",
      failMsg: "Too bright — over half your colors are high-intensity. Ground it with a darker or more muted tone.",
      fixLabel: "Ground the palette",
      fix: () => {
        palette.forEach(c => {
          const hsl = hexToHsl(c.hex);
          if (hsl.l >= 85 || hsl.s >= 88) {
            c.hex = hslToHex({ h: hsl.h, s: Math.max(30, hsl.s - 20), l: clamp(hsl.l - 18, 20, 80) });
          }
        });
        if (!palette.some(c => hexToHsl(c.hex).s <= 15 && hexToHsl(c.hex).l < 30)) {
          const { darkNeutral } = generateSuggestions();
          addColor(darkNeutral, "neutral");
        }
      },
    });

    // No clear main color
    const weighted = [...palette].sort((a, b) => weightOf(b.hex) - weightOf(a.hex));
    const hasHeroRole = palette.some(c => c.role === "hero");
    const top = weighted[0], second = weighted[1];
    const closeCall = top && second && Math.abs(weightOf(top.hex) - weightOf(second.hex)) < 8;
    const noMain = !hasHeroRole && closeCall;
    checks.push({
      key: "main",
      title: "Main color",
      pass: !noMain,
      passMsg: hasHeroRole ? "You've got a clear Hero color assigned." : "One color clearly stands out as the lead.",
      failMsg: "No clear main color — a couple of colors are competing for attention. Assign a Hero in Step 04.",
      fixLabel: "Auto-pick a Hero",
      fix: () => {
        palette.forEach(c => { if (c.role === "hero") c.role = null; });
        if (top) top.role = "hero";
      },
    });

    // Missing neutrals
    const neutrals = palette.filter(c => hexToHsl(c.hex).s <= 15);
    const missingNeutrals = neutrals.length === 0;
    checks.push({
      key: "neutrals",
      title: "Neutrals",
      pass: !missingNeutrals,
      passMsg: `${neutrals.length} neutral${neutrals.length === 1 ? "" : "s"} in your palette to ground the rest.`,
      failMsg: "Missing neutrals — every color is fighting for the spotlight. Add a light and dark neutral.",
      fixLabel: "Add light + dark neutral",
      fix: () => {
        const { lightNeutral, darkNeutral } = generateSuggestions();
        addColor(lightNeutral, "neutral");
        addColor(darkNeutral, "neutral");
      },
    });

    // Hard to read
    let maxRatio = 0;
    for (let i = 0; i < palette.length; i++) {
      for (let j = i + 1; j < palette.length; j++) {
        maxRatio = Math.max(maxRatio, contrastRatio(palette[i].hex, palette[j].hex));
      }
    }
    const hardToRead = maxRatio < 4.5;
    checks.push({
      key: "contrast",
      title: "Readability",
      pass: !hardToRead,
      passMsg: `Best pair hits ${maxRatio.toFixed(2)}:1 — enough for accessible text.`,
      failMsg: `Hard to read — best pair only hits ${maxRatio.toFixed(2)}:1, short of the 4.5:1 needed for text.`,
      fixLabel: "Add readable neutrals",
      fix: () => {
        addColor("#111114", "neutral");
        addColor("#fbfbfa", "neutral");
      },
    });

    return checks;
  }

  /* ---------------- roles / preview ---------------- */

  function autoAssignRoles() {
    palette.forEach(c => (c.role = null));
    const neutralCandidates = palette
      .filter(c => hexToHsl(c.hex).s <= 15)
      .sort((a, b) => hexToHsl(a.hex).l - hexToHsl(b.hex).l);
    if (neutralCandidates.length) {
      neutralCandidates[0].role = "neutral";
      if (neutralCandidates.length > 1) neutralCandidates[neutralCandidates.length - 1].role = "neutral";
    }
    const remaining = palette.filter(c => !c.role);
    const sorted = [...remaining].sort((a, b) => weightOf(b.hex) - weightOf(a.hex));
    if (sorted.length) {
      sorted[0].role = "hero";
      sorted.slice(1).forEach(c => (c.role = "accent"));
    }
  }

  function getByRole(role) {
    return palette.filter(c => c.role === role);
  }

  function previewColors() {
    const suggestions = generateSuggestions();
    const hero = getByRole("hero")[0]?.hex || palette[0]?.hex || "#5b6ee1";
    const accents = getByRole("accent").map(c => c.hex);
    const accent = accents[0] || palette[1]?.hex || hero;
    const neutrals = getByRole("neutral").sort((a, b) => hexToHsl(a.hex).l - hexToHsl(b.hex).l);
    const lightNeutral = neutrals[neutrals.length - 1]?.hex || suggestions.lightNeutral || "#fafafa";
    const darkNeutral = neutrals[0]?.hex || suggestions.darkNeutral || "#18181b";
    return { hero, accent, lightNeutral, darkNeutral };
  }

  /* ---------------- rendering ---------------- */

  const $ = sel => document.querySelector(sel);

  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 1800);
  }

  function renderChips() {
    const row = $("#paletteChips");
    row.innerHTML = "";
    if (palette.length === 0) {
      row.innerHTML = '<div class="chip-empty">No colors yet — add one above or load the example palette.</div>';
      return;
    }
    palette.forEach(c => {
      const chip = document.createElement("div");
      chip.className = "chip";
      chip.innerHTML = `
        <button class="chip-swatch" style="background:${c.hex}" title="Click to edit" data-id="${c.id}"></button>
        <div class="chip-info">
          <input class="chip-hex" value="${c.hex}" data-id="${c.id}" maxlength="7" />
          <span class="chip-role-tag">${c.role || "no role"}</span>
        </div>
        <button class="chip-remove" data-id="${c.id}" title="Remove">✕</button>
      `;
      row.appendChild(chip);
    });

    row.querySelectorAll(".chip-swatch").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.id);
        const input = document.createElement("input");
        input.type = "color";
        const c = palette.find(p => p.id === id);
        input.value = c.hex;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.click();
        input.addEventListener("input", () => {
          c.hex = input.value;
          renderAll();
        });
        input.addEventListener("blur", () => input.remove());
      });
    });
    row.querySelectorAll(".chip-hex").forEach(inp => {
      inp.addEventListener("change", () => {
        const id = Number(inp.dataset.id);
        const norm = normalizeHex(inp.value);
        const c = palette.find(p => p.id === id);
        if (norm) { c.hex = norm; renderAll(); }
        else { inp.value = c.hex; }
      });
    });
    row.querySelectorAll(".chip-remove").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.id);
        palette = palette.filter(p => p.id !== id);
        renderAll();
      });
    });
  }

  function renderSuggestions() {
    const { lightNeutral, darkNeutral, harmonies } = generateSuggestions();
    const el = $("#suggestionRow");
    el.innerHTML = "";
    if (!lightNeutral) {
      el.innerHTML = '<span class="chip-empty">Add a color first to get suggestions.</span>';
      return;
    }
    const items = [
      { label: "Light neutral", hex: lightNeutral },
      { label: "Dark neutral", hex: darkNeutral },
      ...harmonies,
    ];
    items.forEach(item => {
      const div = document.createElement("div");
      div.className = "suggest-chip";
      div.innerHTML = `
        <span class="suggest-swatch" style="background:${item.hex}"></span>
        <span class="suggest-label"><b>${item.label}</b><span>${item.hex}</span></span>
        <button class="suggest-add" title="Add to palette">+</button>
      `;
      div.querySelector(".suggest-add").addEventListener("click", () => {
        addColor(item.hex);
        renderAll();
        showToast(`${item.label} added`);
      });
      el.appendChild(div);
    });
  }

  function renderHealth() {
    const grid = $("#healthGrid");
    const checks = healthChecks();
    grid.innerHTML = "";
    if (!checks) {
      grid.innerHTML = '<p class="health-empty">Add at least 2 colors to run the health check.</p>';
      return;
    }
    checks.forEach(chk => {
      const card = document.createElement("div");
      card.className = `health-card ${chk.pass ? "pass" : "fail"}`;
      card.innerHTML = `
        <div class="health-card-head">
          <span class="health-icon">${chk.pass ? "✓" : "!"}</span>
          <span>${chk.title}</span>
        </div>
        <p>${chk.pass ? chk.passMsg : chk.failMsg}</p>
        ${chk.pass ? "" : `<button class="btn btn-primary btn-sm fix-btn">${chk.fixLabel}</button>`}
      `;
      if (!chk.pass) {
        card.querySelector(".fix-btn").addEventListener("click", () => {
          chk.fix();
          renderAll();
          showToast("Fixed!");
        });
      }
      grid.appendChild(card);
    });
  }

  function renderHarmony() {
    const list = $("#harmonyList");
    const flags = scanHarmony();
    list.innerHTML = "";
    if (palette.length < 2) {
      list.innerHTML = '<p class="health-empty">Add at least 2 colors to run the harmony scan.</p>';
      return;
    }
    if (flags.length === 0) {
      list.innerHTML = '<div class="flag-empty">No troublemakers found — your colors play nicely together. 🎉</div>';
      return;
    }
    flags.forEach(flag => {
      const c = palette.find(p => p.id === flag.id);
      const item = document.createElement("div");
      item.className = "flag-item";
      item.innerHTML = `
        <span class="flag-swatch" style="background:${c.hex}"></span>
        <span class="flag-text"><b>${c.hex}</b> — ${flag.message}</span>
        <button class="btn btn-primary btn-sm">Fix it</button>
      `;
      item.querySelector("button").addEventListener("click", () => applyFix(flag.id, flag.type));
      list.appendChild(item);
    });
  }

  function ratioClass(r) {
    if (r >= 7) return "ratio-aaa";
    if (r >= 4.5) return "ratio-aa";
    if (r >= 3) return "ratio-aalarge";
    return "ratio-fail";
  }
  function ratioLabel(r) {
    if (r >= 7) return "AAA";
    if (r >= 4.5) return "AA";
    if (r >= 3) return "AA Large";
    return "Fail";
  }

  function renderContrast() {
    const table = $("#contrastTable");
    const summary = $("#contrastSummary");
    table.innerHTML = "";
    summary.innerHTML = "";
    if (palette.length < 2) {
      summary.innerHTML = '<p class="health-empty">Add at least 2 colors to test contrast.</p>';
      return;
    }
    const thead = document.createElement("tr");
    thead.innerHTML = "<th></th>" + palette.map(c => `<th><div class="th-swatch" style="background:${c.hex}"></div></th>`).join("");
    table.appendChild(thead);

    let best = { r: 0 }, worst = { r: 99 }, passCount = 0, total = 0;

    palette.forEach(rowC => {
      const tr = document.createElement("tr");
      let cells = `<th><div class="th-swatch" style="background:${rowC.hex}"></div></th>`;
      palette.forEach(colC => {
        if (rowC.id === colC.id) { cells += "<td>—</td>"; return; }
        const r = contrastRatio(rowC.hex, colC.hex);
        if (rowC.id < colC.id) {
          total++;
          if (r >= 4.5) passCount++;
          if (r > best.r) best = { r, a: rowC.hex, b: colC.hex };
          if (r < worst.r) worst = { r, a: rowC.hex, b: colC.hex };
        }
        cells += `<td class="ratio-cell ${ratioClass(r)}">${r.toFixed(2)}</td>`;
      });
      tr.innerHTML = cells;
      table.appendChild(tr);
    });

    summary.innerHTML = `
      <b>${passCount}/${total}</b> pairs pass AA (4.5:1) for normal text.
      ${best.a ? `Best pair: <b>${best.a}</b> on <b>${best.b}</b> — ${best.r.toFixed(2)}:1 (${ratioLabel(best.r)}).` : ""}
      ${worst.a ? `Weakest pair: <b>${worst.a}</b> on <b>${worst.b}</b> — ${worst.r.toFixed(2)}:1 (${ratioLabel(worst.r)}).` : ""}
    `;
  }

  function renderRoles() {
    const list = $("#rolesList");
    list.innerHTML = "";
    if (palette.length === 0) {
      list.innerHTML = '<p class="health-empty">Add colors above to assign roles.</p>';
      return;
    }
    palette.forEach(c => {
      const item = document.createElement("div");
      item.className = "role-item";
      item.innerHTML = `
        <div class="role-swatch" style="background:${c.hex}"></div>
        <span class="role-hex">${c.hex}</span>
        <select class="role-select" data-id="${c.id}">
          <option value="" ${!c.role ? "selected" : ""}>No role</option>
          <option value="hero" ${c.role === "hero" ? "selected" : ""}>Hero</option>
          <option value="accent" ${c.role === "accent" ? "selected" : ""}>Accent</option>
          <option value="neutral" ${c.role === "neutral" ? "selected" : ""}>Neutral</option>
        </select>
      `;
      item.querySelector("select").addEventListener("change", e => {
        c.role = e.target.value || null;
        renderAll();
      });
      list.appendChild(item);
    });
  }

  function renderPreview() {
    const { hero, accent, lightNeutral, darkNeutral } = previewColors();
    const card = $("#previewCard");
    const bg = previewMode === "light" ? lightNeutral : darkNeutral;
    const fg = previewMode === "light" ? darkNeutral : lightNeutral;
    card.style.background = bg;
    card.style.color = fg;
    $("#pvBadge").style.background = accent;
    $("#pvBadge").style.color = contrastRatio(accent, "#000000") > contrastRatio(accent, "#ffffff") ? "#000" : "#fff";
    $("#pvPrimaryBtn").style.background = hero;
    $("#pvPrimaryBtn").style.color = contrastRatio(hero, "#000000") > contrastRatio(hero, "#ffffff") ? "#000" : "#fff";
    $("#pvSecondaryBtn").style.color = fg;
  }

  function renderExport() {
    const cssLines = ["/* Palette Fixer export */", ":root {"];
    const hero = getByRole("hero");
    const accents = getByRole("accent");
    const neutrals = getByRole("neutral").sort((a, b) => hexToHsl(a.hex).l - hexToHsl(b.hex).l);
    if (hero[0]) cssLines.push(`  --color-hero: ${hero[0].hex};`);
    accents.forEach((c, i) => cssLines.push(`  --color-accent-${i + 1}: ${c.hex};`));
    if (neutrals[0]) cssLines.push(`  --color-neutral-dark: ${neutrals[0].hex};`);
    if (neutrals[neutrals.length - 1] && neutrals.length > 1) cssLines.push(`  --color-neutral-light: ${neutrals[neutrals.length - 1].hex};`);
    palette.forEach((c, i) => cssLines.push(`  --color-${i + 1}: ${c.hex};${c.role ? " /* " + c.role + " */" : ""}`));
    cssLines.push("}");
    $("#cssOutput").textContent = palette.length ? cssLines.join("\n") : "/* Add colors to see CSS output */";

    const json = palette.map(c => ({ hex: c.hex, role: c.role }));
    $("#jsonOutput").textContent = palette.length ? JSON.stringify(json, null, 2) : "[]";
  }

  function renderAll() {
    renderChips();
    renderSuggestions();
    renderHealth();
    renderHarmony();
    renderContrast();
    renderRoles();
    renderPreview();
    renderExport();
  }

  /* ---------------- events ---------------- */

  function init() {
    $("#colorPicker").addEventListener("input", e => { $("#hexInput").value = e.target.value; });

    $("#addColorBtn").addEventListener("click", () => {
      const val = $("#hexInput").value || $("#colorPicker").value;
      if (addColor(val)) {
        $("#hexInput").value = "";
        renderAll();
        showToast("Color added");
      } else {
        showToast("Enter a valid hex code, e.g. #5B6EE1");
      }
    });
    $("#hexInput").addEventListener("keydown", e => { if (e.key === "Enter") $("#addColorBtn").click(); });

    $("#loadExampleBtn").addEventListener("click", () => { loadExample(); showToast("Example palette loaded"); });
    $("#clearBtn").addEventListener("click", () => { palette = []; renderAll(); });

    $("#shuffleBtn").addEventListener("click", () => { suggestionSeed += 1; renderSuggestions(); });

    $("#autoAssignBtn").addEventListener("click", () => { autoAssignRoles(); renderAll(); showToast("Roles assigned"); });

    $("#previewLightBtn").addEventListener("click", () => {
      previewMode = "light";
      $("#previewLightBtn").classList.add("active");
      $("#previewDarkBtn").classList.remove("active");
      renderPreview();
    });
    $("#previewDarkBtn").addEventListener("click", () => {
      previewMode = "dark";
      $("#previewDarkBtn").classList.add("active");
      $("#previewLightBtn").classList.remove("active");
      renderPreview();
    });

    $("#copyCssBtn").addEventListener("click", () => {
      navigator.clipboard.writeText($("#cssOutput").textContent).then(() => showToast("CSS copied"));
    });
    $("#copyJsonBtn").addEventListener("click", () => {
      navigator.clipboard.writeText($("#jsonOutput").textContent).then(() => showToast("JSON copied"));
    });

    loadExample();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
