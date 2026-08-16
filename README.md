# Palette Fixer

A free, browser-only clone of the "Color Palette Fixer" concept: drop in your
brand colors and get an instant diagnosis (too bright, no clear main color,
missing neutrals, hard to read) plus one-click fixes — no signup, no
watermark, no server.

## What it does

1. **Build a palette** — add colors by hex code or color picker; get smart
   light-neutral, dark-neutral, and harmony (complementary/analogous/triadic)
   suggestions you can add with one click.
2. **Palette health check** — four pass/fail cards (Balance, Main color,
   Neutrals, Readability) that mirror the classic palette complaints, each
   with a one-click fix.
3. **Harmony scan** — flags individual colors that are too dark, too vibrant,
   or clash in hue with the rest of the palette, with a one-click fix per
   color.
4. **Contrast test** — a full pairwise WCAG contrast matrix (AA / AAA / AA
   Large / Fail) for every color combo.
5. **Assign roles** — tag colors as Hero, Accent, or Neutral, or auto-assign
   them with one click.
6. **Live preview** — see the palette applied to a sample UI in light and
   dark mode.
7. **Export** — copy the palette as CSS custom properties or JSON.

Everything runs client-side in vanilla HTML/CSS/JS — no build step, no
dependencies, no tracking. Colors never leave the browser.

## Running locally

Just open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
```

## Deploying for free

This is a static site, so any free static host works:

- **GitHub Pages** — Settings → Pages → Deploy from branch → pick this
  branch and `/ (root)`.
- **Netlify / Vercel / Cloudflare Pages** — drag-and-drop the folder or
  connect the repo; no build command needed.
