---
name: oil-visual-audit
description: Headless Chrome or Edge screenshot capture, DOM layout, WCAG contrast, and optional --seo technical SEO/metadata auditing, plus 2x showcase card rendering over CDP. Use when verifying HTML or dev-server layouts across viewports, checking rendered metadata, or rendering launch cards; do not use without a local Chromium-based browser.
license: MIT
---

# Zero-Dependency Browser Visual Audit & Showcase Renderer

Capture multi-viewport PNG screenshots, run deterministic DOM/layout/contrast and optional `--seo` metadata audits, and render `@2x` product showcase cards directly over Chrome DevTools Protocol (`Node 22+` native `WebSocket`) using locally installed Chrome, Chromium, or Edge.

## 1. Multi-viewport page audit

Run [scripts/visual-audit.mjs](scripts/visual-audit.mjs) (backed by [scripts/chrome-cdp.mjs](scripts/chrome-cdp.mjs) and [scripts/seo-audit.mjs](scripts/seo-audit.mjs)) against a local HTML file or running dev server URL:

```bash
node .agents/skills/oil-visual-audit/scripts/visual-audit.mjs ./dist/index.html --size desktop,mobile --dpr 2 --seo --out ./shots --json
```

### Supported audit flags

- `--size <list>`: comma-separated viewports (`desktop` = `1440x900`, `mobile` = `390x844`, or custom `WxH`).
- `--dpr <n>`: device scale factor (`1` or `2`, default `1` for audits, `2` for showcase).
- `--full`: capture full document scroll height instead of viewport height.
- `--seo`: run deterministic technical SEO and metadata checks on the rendered DOM and include a top-level `seo` report in `audit-report.json` (evaluated once per page load).
- `--out <dir>`: output directory for PNGs and `audit-report.json` (default `./shots`).
- `--strict`: exit non-zero when layout, image, console, contrast, or `--seo` errors occur.
- `--dry-run`: validate arguments and target resolution without launching a browser.
- `CHROME_PATH`: optional environment override for Chrome, Chromium, or Edge binary location.

### Automated checks per viewport

1. **Horizontal overflow**: flags pages where `scrollWidth > innerWidth + 2` without intentional `overflow-x: hidden|clip`.
2. **Broken images**: detects `<img>` elements that finished loading with `naturalWidth === 0`.
3. **Typography & mobile safety**: flags `<11px` visible text, `<16px` mobile inputs (`<=480px`), and interactive controls smaller than `44x44px` on mobile.
4. **WCAG contrast & stuck visibility**: samples foreground/background luminance (`>= 4.5:1` under `14px`, `>= 3.0:1` normal text) and visible above-the-fold content stuck at `opacity <= 0.05`.
5. **Runtime errors**: captures page console errors and uncaught exceptions.

### Optional `--seo` metadata checks

- **Document tags**: `<html lang>` presence and tag format, `<title>` length (`10–70` chars), meta `description` length (`50–170` chars), and meta `viewport`.
- **Indexing & canonicals**: robots/googlebot `noindex` or `none` guard, single absolute HTTP(S) canonical URL, and OpenGraph (`og:title`, `og:description`, `og:image` absolute HTTP(S) URL).
- **Structure & schema**: single visible `<h1>`, non-skipped heading hierarchy, and JSON-LD `schema.org` parsing (`@context`, `@type` or `@graph`).
- **Accessibility & crawlability**: visible non-decorative images with `alt` attributes, no `javascript:` anchors, and descriptive link text.

## 2. Render `@2x` showcase cards

Render launch, comparison, or changelog cards for READMEs and release notes from a JSON spec without image-generation API keys:

```bash
node .agents/skills/oil-visual-audit/scripts/visual-audit.mjs --showcase ./cards.spec.json --out ./shots --json
```

See [showcase-spec.md](references/showcase-spec.md) for themes (`warm-paper`, `dark-studio`, `cool-gallery`, `blueprint-grid`), ratios (`16:9`, `4:3`, `1:1`), and layouts (`hero`, `split-compare`, `before-after`, `changelog-card`).
