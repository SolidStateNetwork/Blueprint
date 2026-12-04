---
name: oil-visual-audit
description: Headless Chrome or Edge screenshot capture, DOM layout and WCAG contrast auditing, and 2x showcase card rendering over CDP. Use when verifying HTML or dev-server layouts across viewports or rendering launch cards; do not use without a local Chromium-based browser.
license: MIT
---

# Zero-Dependency Browser Visual Audit & Showcase Renderer

Capture multi-viewport PNG screenshots, run deterministic DOM/layout/contrast audits, and render `@2x` product showcase cards directly over Chrome DevTools Protocol (`Node 22+` native `WebSocket`) using locally installed Chrome, Chromium, or Edge.

## 1. Multi-viewport page audit

Run [scripts/visual-audit.mjs](scripts/visual-audit.mjs) (backed by [scripts/chrome-cdp.mjs](scripts/chrome-cdp.mjs)) against a local HTML file or running dev server URL:

```bash
node .agents/skills/oil-visual-audit/scripts/visual-audit.mjs ./dist/index.html --size desktop,mobile --dpr 2 --out ./shots --json
```

### Supported audit flags

- `--size <list>`: comma-separated viewports (`desktop` = `1440x900`, `mobile` = `390x844`, or custom `WxH`).
- `--dpr <n>`: device scale factor (`1` or `2`, default `1` for audits, `2` for showcase).
- `--full`: capture full document scroll height instead of viewport height.
- `--out <dir>`: output directory for PNGs and `audit-report.json` (default `./shots`).
- `--strict`: exit non-zero when layout, image, console, or contrast errors occur.
- `--dry-run`: validate arguments and target resolution without launching a browser.
- `CHROME_PATH`: optional environment override for Chrome, Chromium, or Edge binary location.

### Automated checks per viewport

1. **Horizontal overflow**: flags pages where `scrollWidth > innerWidth + 2` without intentional `overflow-x: hidden|clip`.
2. **Broken images**: detects `<img>` elements that finished loading with `naturalWidth === 0`.
3. **Typography & mobile safety**: flags `<11px` visible text, `<16px` mobile inputs (`<=480px`), and interactive controls smaller than `44x44px` on mobile.
4. **WCAG contrast & stuck visibility**: samples foreground/background luminance (`>= 4.5:1` under `14px`, `>= 3.0:1` normal text) and visible above-the-fold content stuck at `opacity <= 0.05`.
5. **Runtime errors**: captures page console errors and uncaught exceptions.

## 2. Render `@2x` showcase cards

Render launch, comparison, or changelog cards for READMEs and release notes from a JSON spec without image-generation API keys:

```bash
node .agents/skills/oil-visual-audit/scripts/visual-audit.mjs --showcase ./cards.spec.json --out ./shots --json
```

See [showcase-spec.md](references/showcase-spec.md) for themes (`warm-paper`, `dark-studio`, `cool-gallery`, `blueprint-grid`), ratios (`16:9`, `4:3`, `1:1`), and layouts (`hero`, `split-compare`, `before-after`, `changelog-card`).
